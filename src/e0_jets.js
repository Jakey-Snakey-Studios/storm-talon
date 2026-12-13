// ================= 3D jets =================
// Real-time fighter models (Zuujis aircraft pack, CC0, cleaned up in Blender: src/tools/export_jets.py).
// Paint is done in the shader in the model's own space, so it stays crisp at any size:
// base colour or 3-tone camo, straight panel seams, soft grime, glossy canopy.
// Moving parts (F-16): flaperons and tailplanes move with roll and pitch, the rudder with yaw.
// Every jet gets afterburner flames on its real nozzles and wingtip vapour when it pulls hard.
const J3 = {};
const JSCHEME = {
  f16: 'grey', fa18: 'navy', f15: 'dark', f22: 'stealth', t38: 'grey', f35: 'stealth', f14: 'navy', rafale: 'grey',
  mig15: 'olive', mig29: 'desert', f4: 'camo', a10: 'olive', typhoon: 'red', su27: 'red'
};
// main, secondary, accent, camo (3 tones) or null; linear-ish sRGB
const JPAINT = {
  grey:    ['#8e99a3', '#6b7680', '#33414e', null],
  navy:    ['#7f8c99', '#5d6a77', '#2d3640', null],
  dark:    ['#66717b', '#4c5660', '#262e36', null],
  stealth: ['#565d63', '#454b51', '#30353a', null],
  olive:   ['#5a5e3e', '#41452c', '#2a2c1e', ['#5a5e3e', '#3d4129', '#6b6649']],
  desert:  ['#97835f', '#6e5d42', '#3b3226', ['#97835f', '#76644a', '#b39f7b']],
  camo:    ['#56603f', '#3b4229', '#2b2f22', ['#56603f', '#6f6347', '#30361f']],
  red:     ['#6c7277', '#4f5559', '#7a2a20', ['#6c7277', '#545a5f', '#80868a']]
};
const JET_GLSL_NOISE = `
float jh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float jn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(jh(i), jh(i + vec3(1,0,0)), f.x), mix(jh(i + vec3(0,1,0)), jh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(jh(i + vec3(0,0,1)), jh(i + vec3(1,0,1)), f.x), mix(jh(i + vec3(0,1,1)), jh(i + vec3(1,1,1)), f.x), f.y), f.z); }
float jfbm(vec3 p){ return jn(p) * .55 + jn(p * 2.1) * .3 + jn(p * 4.3) * .15; }
`;
function jetPaintMat(hex, camo, opt = {}) {
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: opt.rough ?? .46, metalness: opt.metal ?? .32, envMapIntensity: .9 });
  // opt.det: a jet's baked detail texture (src/tools/remaster_jet.py): soft shadows and markings over the paint
  const U = { uDet: { value: opt.det || null }, uC1: { value: new THREE.Color(camo ? camo[0] : hex) }, uC2: { value: new THREE.Color(camo ? camo[1] : hex) }, uC3: { value: new THREE.Color(camo ? camo[2] : hex) }, uCamo: { value: camo ? 1 : 0 }, uSeam: { value: opt.seam ?? 1 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vJP; varying vec2 vJUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vJP = position; vJUv = uv;');
    sh.fragmentShader = 'varying vec3 vJP; varying vec2 vJUv;\nuniform vec3 uC1, uC2, uC3; uniform float uCamo, uSeam; uniform sampler2D uDet;\n' + JET_GLSL_NOISE +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 jp = vJP * 18.;
  if (uCamo > .5) { float c = jfbm(jp * .22 + 3.1); diffuseColor.rgb = c < .45 ? uC1 : c < .6 ? uC2 : uC3; }
  // panel seams: straight lines along and across the airframe, broken every few panels
  vec2 g = vec2(vJP.z * 22., vJP.x * 30. + floor(vJP.z * 22.) * .5);
  vec2 d = abs(fract(g) - .5); float seam = smoothstep(.47, .5, max(d.x, d.y * .9));
  float rivet = smoothstep(.43, .5, d.x) * step(.6, fract(vJP.x * 90.)) * .4;
  float grime = mix(.86, 1.04, jfbm(jp * 1.7));
  diffuseColor.rgb *= grime * (1. - .42 * seam * uSeam) * (1. - .12 * rivet * uSeam);
#ifdef JDET
  vec4 jdt = texture2D(uDet, vJUv); diffuseColor.rgb = diffuseColor.rgb * jdt.a + jdt.rgb;
#endif`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor * mix(.85, 1.25, jfbm(vJP * 30.)), .05, 1.);');
  };
  if (opt.det) m.defines = { JDET: '' };
  m.customProgramCacheKey = () => 'jetpaint' + (opt.det ? 'd' : '');
  return m;
}
const FLAMEMAT = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  // instanceMatrix: enemy engine flames are drawn as one shared batch (0.9.9)
  vertexShader: 'varying vec2 vU; void main(){ vU = uv; vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n gl_Position = projectionMatrix * modelViewMatrix * p; }',
  fragmentShader: `varying vec2 vU; uniform float uT;
  void main(){ float a = vU.y; // 1 at the nozzle, 0 at the tip
    float core = pow(a, 3.); vec3 c = mix(vec3(1., .42, .12), vec3(1., .86, .6), core) + vec3(.5, .6, 1.) * pow(a, 10.) ;
    float diamonds = .75 + .25 * sin(a * 28. - uT * 40.);
    gl_FragColor = vec4(c * (1.6 * a * diamonds), a * a); }`
});
// alien engines burn in the ship's own colour (same moving shock diamonds, shares the flame clock)
const FLAMEC = {};
function flameMatFor(hex) {
  if (FLAMEC[hex]) return FLAMEC[hex];
  const c = new THREE.Color(hex);
  return FLAMEC[hex] = new THREE.ShaderMaterial({ uniforms: { uT: FLAMEMAT.uniforms.uT, uC: { value: c } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: FLAMEMAT.vertexShader,
    fragmentShader: `varying vec2 vU; uniform float uT; uniform vec3 uC;
  void main(){ float a = vU.y; float core = pow(a, 3.); vec3 c = mix(uC, vec3(1.), core * .8);
    float diamonds = .75 + .25 * sin(a * 28. - uT * 40.);
    gl_FragColor = vec4(c * (1.7 * a * diamonds), a * a); }` });
}
const FLAMEGEO = new THREE.ConeGeometry(.5, 1, 12, 1, true).rotateX(-PI / 2).translate(0, 0, .5); // tip toward +z (behind a nose-forward jet)
async function loadJets3D() {
  await Promise.all(Object.keys(JSCHEME).map(async k => {
    const root = await loadGlb('models/jets/' + k + '.glb');
    // find nozzles (dark parts at the tail) and wingtips (widest point), in model space (nose -z, length 1)
    const eng = [], tip = { x: 0, y: 0, z: 0 }, fus = { top: -9, bot: 9, side: 0 };
    root.updateMatrixWorld(true);
    // zero-length normals (from bevelled slivers) light as NaN and bloom spreads them into black squares: fix them
    root.traverse(o => { if (!o.isMesh) return; const n = o.geometry.attributes.normal; if (!n) { o.geometry.computeVertexNormals(); return }
      for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i), l = M.hypot(x, y, z); if (!(l > 1e-5)) n.setXYZ(i, 0, 1, 0); else if (M.abs(l - 1) > 1e-3) n.setXYZ(i, x / l, y / l, z / l) } });
    root.traverse(o => {
      if (!o.isMesh) return; const p = o.geometry.attributes.position, v = V3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        if (o.material.name === 'dark' && v.z > .36) eng.push(v.clone());
        if (o.material.name !== 'glass' && M.abs(v.x) > tip.x) { tip.x = M.abs(v.x); tip.z = v.z; tip.y = v.y }
        if (M.abs(v.x) < .03 && v.z > -.3 && v.z < .2) { fus.top = M.max(fus.top, v.y); fus.bot = M.min(fus.bot, v.y) }
        if (M.abs(v.z) < .06 && v.y < .03) fus.side = M.max(fus.side, M.abs(v.x));
      }
    });
    const side = s => { const a = eng.filter(v => s ? (s > 0 ? v.x > .012 : v.x < -.012) : true); if (!a.length) return null; const c = V3(); let zmax = -9; for (const v of a) { c.add(v); zmax = M.max(zmax, v.z) } c.multiplyScalar(1 / a.length); c.z = zmax; const r = M.max(...a.map(v => M.hypot(v.x - c.x, v.y - c.y))); return { p: c, r } };
    const L = side(-1), R = side(1);
    const nozzles = L && R && M.abs(L.p.x - R.p.x) > .05 ? [L, R] : [side(0) || { p: V3(0, 0, .5), r: .03 }];
    if (fus.top < -1) { fus.top = .02; fus.bot = -.1 } fus.side = M.min(M.max(fus.side, .05), tip.x * .4);
    let det = null; root.traverse(o => { if (o.isMesh && o.material.map) det = o.material.map }); // remastered jets carry a detail texture
    J3[k] = { root, nozzles, tip, fus, det };
  }));
}

// ================= alien craft (the player's ships) =================
// The player is an alien scout fighting Earth's air forces, so the player flies Sketchfab sci-fi craft (credits in
// CREDITS.md) while the enemies stay real Earth jets. Each model is centred, turned nose to -z and scaled to length 1
// so it fits the same pipeline as the jets (flames, wingtip vapour, kit), keeping its own textures.
const ALIEN = { silverwing: { flip: 1, glow: 0x46c8ff }, vtolglider: { flip: 1, glow: 0x9cff6a }, deathrow: { flip: 1, glow: 0xff9a3c }, sonicwing: { flip: 1, glow: 0xb07bff },
  // Mantis: the model came on a display stand (a strut and a floor plate) that lifted it off the pad; its engines are the two tail fins
  helo: { flip: 1, glow: 0x2fffd0, drop: ['Object_71', 'Object_76'], tip: [.2, 0, .02], nz: [[-.3, .07, .47], [.3, .07, .47]] }, maxdelta: { flip: 1, glow: 0xff5a3c }, northstar: { flip: 1, ry: -PI / 2, glow: 0x9ad6ff }, gunship: { flip: 1, glow: 0xffb000 } };
async function loadAliens3D() {
  await Promise.all(Object.keys(ALIEN).map(async k => {
    const raw0 = await loadGlb('models/st/' + k + '.glb'), raw = new THREE.Group(); raw.add(raw0); raw0.rotation.y = ALIEN[k].ry || 0;
    if (ALIEN[k].drop) { const gone = []; raw0.traverse(o => { if (ALIEN[k].drop.includes(o.name)) gone.push(o) }); for (const o of gone) o.parent.remove(o) }
    raw.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(raw), c = box.getCenter(V3()), sz = box.getSize(V3());
    const s = 1 / sz.z, root = new THREE.Group(), inner = new THREE.Group();
    raw.position.sub(c); inner.add(raw); inner.scale.setScalar(s); if (ALIEN[k].flip) inner.rotation.y = PI; root.add(inner);
    root.updateMatrixWorld(true);
    const tip = { x: 0, y: 0, z: 0 }, fus = { top: -9, bot: 9, side: 0 }, rear = [];
    root.traverse(o => {
      if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
      // glossy hulls: the sun glint overflowed the bloom buffer and showed as a square of light, so keep a little roughness
      for (const mm of [].concat(o.material)) { if ('envMapIntensity' in mm) mm.envMapIntensity = .45; if ('roughness' in mm) mm.roughness = M.max(mm.roughness ?? 1, .42); if (mm.emissiveIntensity > 1) mm.emissiveIntensity = 1 } // glossy black hulls read white under the hangar's bright reflections
      const n = o.geometry.attributes.normal; if (!n) o.geometry.computeVertexNormals();
      const p = o.geometry.attributes.position, v = V3(), step = M.max(1, M.floor(p.count / 4000));
      for (let i = 0; i < p.count; i += step) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        if (M.abs(v.x) > tip.x) { tip.x = M.abs(v.x); tip.z = v.z; tip.y = v.y }
        if (M.abs(v.x) < .04 && v.z > -.3 && v.z < .2) { fus.top = M.max(fus.top, v.y); fus.bot = M.min(fus.bot, v.y) }
        if (M.abs(v.z) < .06) fus.side = M.max(fus.side, M.abs(v.x));
        if (v.z > .38) rear.push(v.clone());
      }
    });
    if (fus.top < -1) { fus.top = .03; fus.bot = -.05 } fus.side = M.min(M.max(fus.side, .05), tip.x * .4);
    // engines: the back edge of the hull, one either side of the centre (or one in the middle)
    let nozzles;
    const side = sg => { const a = rear.filter(v => (sg > 0 ? v.x > .02 : v.x < -.02) && M.abs(v.x) < tip.x * .32); if (a.length < 3) return null; a.sort((p, q) => q.z - p.z); const top = a.slice(0, M.max(3, a.length / 6 | 0)), m = V3(); for (const v of top) m.add(v); m.multiplyScalar(1 / top.length); m.x = M.sign(m.x) * M.min(M.abs(m.x), tip.x * .35); return { p: m, r: .035 } };
    const L = side(-1), R = side(1);
    nozzles = ALIEN[k].nz ? ALIEN[k].nz.map(a => ({ p: V3(...a), r: .035 })) : L && R ? [L, R] : [{ p: V3(0, 0, .48), r: .05 }];
    if (ALIEN[k].tip) { tip.x = ALIEN[k].tip[0]; tip.y = ALIEN[k].tip[1]; tip.z = ALIEN[k].tip[2] } // weapon pods hang here
    J3[k] = { root, nozzles, tip, fus, keep: 1, alien: 1, glow: ALIEN[k].glow };
  }));
}
// a jet ready to fly: nose toward +z (the game's ship convention), length len
// shared = enemy jets: every jet of one type and paint uses the same materials (0.9.5), so their parts batch together;
// they flash on hits by swapping to a lit copy instead of changing a material all of them share
const JMC = {};
function jet3D(key, len, scheme, shared) {
  const J = J3[key], P0 = JPAINT[scheme || JSCHEME[key]] || JPAINT[Object.keys(JPAINT)[0]], ck = key + '|' + (scheme || JSCHEME[key]);
  const mats = shared && JMC[ck] ? JMC[ck] : { main: jetPaintMat(P0[0], P0[3], { det: J.det }), sec: jetPaintMat(P0[1], null, { det: J.det }), acc: jetPaintMat(P0[2], null, { det: J.det }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1b2733, roughness: .22, metalness: .2, envMapIntensity: 1.6 }), // not glassier: a sharper sun glint overflows the half-float buffer and bloom turns it into black squares
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: .55, metalness: .75 }) };
  if (shared) JMC[ck] = mats;
  const m = J.root.clone(true); const parts = {};
  m.traverse(o => {
    if (o.isMesh) { if (!J.keep) o.material = mats[o.material.name] || mats.main; o.castShadow = true; o.receiveShadow = true }
    if (/^(flap|stab)_[LR]$|^rudder$/.test(o.name)) parts[o.name] = o;
  });
  m.rotation.y = PI; m.scale.setScalar(len);
  const flames = [];
  for (const n of J.nozzles) {
    const FM = J.glow ? flameMatFor(J.glow) : FLAMEMAT; const f = new THREE.Mesh(FLAMEGEO, FM); f.userData.noFlash = true; f.position.copy(n.p); f.scale.set(n.r * 1.7, n.r * 1.7, .2); f.renderOrder = 5; m.add(f); flames.push(f);
    const g = new THREE.Mesh(FLAMEGEO, FM); g.userData.noFlash = true; g.position.copy(n.p); g.scale.set(n.r * .9, n.r * .9, .12); g.renderOrder = 6; m.add(g); flames.push(g);
  }
  const inner = new THREE.Group(); inner.add(m);
  inner.userData.jet = { key, len, parts, flames, tip: J.tip, fus: J.fus, alien: J.alien, nozzles: J.nozzles, mats, thr: .5, vap: 0, shared: !!shared };
  inner.userData.flashMat = FLASHMAT;
  return inner;
}
// drive moving parts, flames and vapour. roll/pitch/yaw are -1..1 control inputs, thr 0..1 (1.6 = afterburner)
function animJet(inner, dt, roll, pitch, yaw, thr) {
  const J = inner.userData.jet; if (!J) return;
  const p = J.parts, k = M.min(1, dt * 12);
  if (p.flap_L) { p.flap_L.rotation.x = lerp(p.flap_L.rotation.x, (roll - pitch * .4) * .45, k); p.flap_R.rotation.x = lerp(p.flap_R.rotation.x, (-roll - pitch * .4) * .45, k) }
  if (p.stab_L) { p.stab_L.rotation.x = lerp(p.stab_L.rotation.x, (pitch + roll * .5) * .35, k); p.stab_R.rotation.x = lerp(p.stab_R.rotation.x, (pitch - roll * .5) * .35, k) }
  if (p.rudder) p.rudder.rotation.z = lerp(p.rudder.rotation.z, yaw * .4, k);
  J.thr = lerp(J.thr, thr, M.min(1, dt * 6));
  const fl = .88 + M.random() * .24;
  for (let i = 0; i < J.flames.length; i++) { const f = J.flames[i]; f.scale.z = (i % 2 ? .1 : .18) * (.4 + J.thr) * fl * (J.fk || 1); f.visible = J.thr > .05 }
}
// wingtip vapour: thin white streaks off the tips when the jet banks hard or boosts
function jetVapour(inner, x, y, z, amt) {
  const J = inner.userData.jet; if (!J || amt < .05) return;
  const s = J.len, tx = J.tip.x * s, tz = -J.tip.z * s; // model z is flipped by the nose-forward turn
  const c = M.cos(inner.rotation.z || 0);
  for (const sd of [-1, 1]) SOFT.add({ x: x + sd * tx * c, y: y + sd * tx * M.sin(inner.rotation.z || 0) * .3, z: z + tz, vz: 6, life: .5, s0: .25, s1: .7, f0: 7, r: 1, g: 1, b: 1, a0: .45 * amt, a1: 0, gs: 1 });
}

// ================= physical upgrades (the ship's kit) =================
// Every upgrade and equipped weapon shows on the hull as a proper module: chamfered armour, emitter pylons with
// spinning rings, bell nozzles, a reactor spine of pulsing cells, weapon pods that differ by weapon, real missiles on
// rails. Plates take the ship's trim colour and every light takes its glow colour, so customising the look restyles
// the modules too. Model space: nose toward -z, length 1, wingtip at J.tip.
function kitMats(lk) {
  const L = lk || lookOf(S.jet), trim = lookCol('trim', L.trim, L) ?? 0x3b434b, glw = new THREE.Color(lookCol('glow', L.glow, L));
  const gm = (i = 1.6) => new THREE.MeshStandardMaterial({ color: glw.clone().multiplyScalar(.15), emissive: glw, emissiveIntensity: i, roughness: .3 });
  return {
    plate: new THREE.MeshStandardMaterial({ color: trim, roughness: .48, metalness: .75 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: .6, metalness: .6 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: .38, metalness: .9 }),
    glow: gm(1.7), glowS: gm(1.1),
    ord: new THREE.MeshStandardMaterial({ color: 0x6d6a5c, roughness: .55, metalness: .35 }),
    red: new THREE.MeshStandardMaterial({ color: 0x8a1d14, emissive: 0x3a0603, roughness: .5, metalness: .2 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x103318, emissive: 0x55ff8a, emissiveIntensity: .9, roughness: .15, transparent: true, opacity: .8 }),
  };
}
function kitOf(jetKey) {
  const up = (S.jets && S.jets[jetKey]) || { a: 0, s: 0, e: 0, r: 0 };
  const mine = jetKey === S.jet;
  return { a: up.a | 0, s: up.s | 0, e: up.e | 0, r: up.r | 0, p: mine ? S.eq.p : 'vulcan', pl: mine ? (S.arms[S.eq.p] || 1) : 1, sec: mine ? S.eq.s : null, sl: mine && S.eq.s ? (S.arms[S.eq.s] || 1) : 0, u: mine ? S.eq.u : null };
}
function kitSig(k) { return [k.a, k.s, k.e, k.r, k.p, k.pl, k.sec, k.sl, k.u].join(',') }
const KG = {}; // shared geometry
function kgeo(name, make) { return KG[name] || (KG[name] = make()) }
// The hull is found by ray-casting onto the model itself, so modules sit on the skin of any ship shape: armour
// plates follow the curve of the top surface, reactor cells run down the spine, gun pods hang on struts from the
// underside. Results are cached per ship model.
const KRAY = new THREE.Raycaster(), KV = new THREE.Vector3(), KD = new THREE.Vector3();
function kitSurf(J, m, meshes, x, z, top) {
  const key = (top ? 't' : 'b') + x.toFixed(3) + ',' + z.toFixed(3), C = J.surfC || (J.surfC = {}); if (C[key] !== undefined) return C[key];
  const hit = (xx, zz) => { KV.set(xx, top ? 1 : -1, zz); m.localToWorld(KV); KD.set(0, top ? -1 : 1, 0).applyQuaternion(m.getWorldQuaternion(new THREE.Quaternion())); KRAY.set(KV, KD.normalize()); KRAY.far = 10;
    const h = KRAY.intersectObjects(meshes, false)[0]; return h ? m.worldToLocal(h.point.clone()) : null };
  const p = hit(x, z); if (!p) return C[key] = null;
  const e = .012, px = hit(x + e, z), pz = hit(x, z + e); let n = V3(0, top ? 1 : -1, 0);
  if (px && pz) { n = V3().crossVectors(pz.clone().sub(p), px.clone().sub(p)).normalize(); if ((n.y < 0) === top) n.negate() }
  return C[key] = { p, n };
}
function addKit(inner, k, lk) {
  const J = inner.userData.jet; if (!J) return; const m = inner.children[0], M0 = kitMats(lk);
  if (J.kit) { m.remove(J.kit); J.kit = null }
  inner.updateMatrixWorld(true);
  const meshes = []; m.traverse(o => { if (o.isMesh && !o.userData.noFlash) meshes.push(o) });
  const g = new THREE.Group(); g.name = 'kit'; J.kit = g; J.glow = []; J.anim = []; J.kitM = M0;
  const tw = J.tip.x, tz = J.tip.z, ty = J.tip.y || 0, F = J.fus || { top: .02, bot: -.1, side: .08 }, nz = J.nozzles;
  const top = F.top, mid = (F.top + F.bot) / 2;
  const put = (o, x, y, z, par = g) => { o.position.set(x, y, z); o.castShadow = true; par.add(o); return o };
  const glow = o => { o.userData.noFlash = true; J.glow.push(o); return o };
  const spin = (o, ax, sp, fire) => { J.anim.push({ o, k: 'spin', ax, sp, fire }); return o };
  const surf = (x, z, t = true) => kitSurf(J, m, meshes, x, z, t);
  const UP = V3(0, 1, 0);
  // a group sitting on the hull at (x, z), its local +y along the surface normal
  const onHull = (x, z, t = true, lift = .002, yaw = 0) => { const s = surf(x, z, t); if (!s) return null; const G0 = new THREE.Group(); G0.position.copy(s.p).addScaledVector(s.n, lift); G0.quaternion.setFromUnitVectors(UP, s.n); if (yaw) G0.rotateY(yaw); g.add(G0); return G0 };
  const plateGeo = (w, d, h) => kgeo('pl' + [w, d, h].map(v => v.toFixed(3)).join('_'), () => { const r = M.min(w, d) * .25, sh = new THREE.Shape(); sh.moveTo(-w / 2 + r, -d / 2); sh.lineTo(w / 2 - r, -d / 2); sh.lineTo(w / 2, -d / 2 + r); sh.lineTo(w / 2, d / 2 - r); sh.lineTo(w / 2 - r, d / 2); sh.lineTo(-w / 2 + r, d / 2); sh.lineTo(-w / 2, d / 2 - r); sh.lineTo(-w / 2, -d / 2 + r); sh.closePath();
    const e = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelThickness: h * .4, bevelSize: M.min(w, d) * .07, bevelSegments: 1 }); e.rotateX(-PI / 2); return e });
  const mesh = (geo, mat, par, x = 0, y = 0, z = 0) => put(new THREE.Mesh(geo, mat), x, y, z, par);
  const cyl = (r0, r1, l, mat, x, y, z, seg = 12, par) => mesh(kgeo('cy' + [r0, r1, l, seg].join('_'), () => new THREE.CylinderGeometry(r0, r1, l, seg).rotateX(PI / 2)), mat, par, x, y, z);
  const ball = (r, mat, x, y, z, par) => mesh(kgeo('b' + r, () => new THREE.SphereGeometry(r, 14, 10)), mat, par, x, y, z);
  const ring = (r, t, mat, x, y, z, par) => mesh(kgeo('r' + r + '_' + t, () => new THREE.TorusGeometry(r, t, 6, 24)), mat, par, x, y, z);
  const cone = (r, l, mat, x, y, z, par) => mesh(kgeo('c' + r + '_' + l, () => new THREE.ConeGeometry(r, l, 10).rotateX(-PI / 2)), mat, par, x, y, z);
  const box = (w, h, d, mat, x, y, z, par) => mesh(kgeo('bx' + [w, h, d].join('_'), () => new THREE.BoxGeometry(w, h, d)), mat, par, x, y, z);
  // an armour plate on the skin: chamfered, a glowing seam along its inner edge from level 2
  const armour = (x, z, w, d, yaw = 0) => { const G0 = onHull(x, z, true, .001, yaw); if (!G0) return; mesh(plateGeo(w, d, .005), M0.plate, G0);
    if (k.a >= 2) glow(box(.002, .0025, d * .8, M0.glowS, -M.sign(x || 1) * w * .42, .007, 0, G0)); for (const sz of [-1, 1]) box(.004, .003, .004, M0.metal, M.sign(x || 1) * w * .3, .007, sz * d * .32, G0) };
  const sideX = M.max(F.side * 1.1, tw * .16);

  // ---- Armour: plates follow the top skin; more of them with level, then a nose cap
  if (k.a >= 1) { const rows = [[sideX, .04, .05, .1], [sideX * 1.05, -.08, .045, .07]];
    if (k.a >= 3) rows.push([tw * .4, tz + .02, .07, .06], [sideX * 1.1, .17, .045, .08]);
    if (k.a >= 4) rows.push([tw * .6, tz + .03, .06, .05]);
    for (const [x, z, w, d] of rows) for (const s of [-1, 1]) armour(s * x, z, w, d, s * .05);
    if (k.a >= 5) { const G0 = onHull(0, -.3, true, .002); if (G0) { mesh(plateGeo(.05, .07, .006), M0.plate, G0); for (const s of [-1, 1]) cone(.005, .04, M0.metal, s * .016, .006, -.045, G0) } } }
  // ---- Reactor: a raised spine of cells along the centre line that pulse in sequence; heat-sink fins from 4
  if (k.r >= 1) { const n = 2 + k.r;
    for (let i = 0; i < n; i++) { const z = -.06 + i * .045, G0 = onHull(0, z, true, .002); if (!G0) continue; mesh(plateGeo(.03, .036, .006), M0.dark, G0);
      const mt = M0.glow.clone(); glow(box(.018, .006, .02, mt, 0, .008, 0, G0)); J.anim.push({ k: 'pulse', mat: mt, ph: i * .7, base: 1.6 }) }
    if (k.r >= 4) for (const s of [-1, 1]) { const G0 = onHull(s * sideX * .75, .2, true, .001); if (G0) for (let i = 0; i < 4; i++) box(.026, .014, .003, M0.plate, 0, .008, -.015 + i * .01, G0) } }
  // ---- Shield: emitter pylons on the wingtips with a glowing core and a spinning ring; a dorsal emitter with orbiting nodes from 3
  if (k.s >= 1) for (const s of [-1, 1]) { const x = s * tw * .97, z = tz - .01;
    cyl(.01, .005, .1, M0.metal, x, ty, z); glow(ball(.01 + k.s * .002, M0.glow, x, ty, z - .065));
    const rg = new THREE.Group(); put(rg, x, ty, z - .065); glow(ring(.022 + k.s * .002, .0025, M0.glowS, 0, 0, 0, rg)); spin(rg, 'y', 2.2 * s);
    if (k.s >= 5) { const r2 = glow(ring(.03, .0018, M0.glowS, 0, 0, 0, rg)); r2.rotation.x = PI / 2 } }
  if (k.s >= 3) { const G0 = onHull(0, .12, true, .002); if (G0) { cyl(.006, .008, .02, M0.metal, 0, .008, 0, 8, G0).rotation.x = 0; const og = new THREE.Group(); put(og, 0, .03, 0, G0); glow(ball(.011, M0.glow, 0, 0, 0, og));
    for (let i = 0; i < 3; i++) { const a = i * TAU / 3; glow(ball(.005, M0.glow, M.cos(a) * .026, 0, M.sin(a) * .026, og)) } spin(og, 'y', 1.6) } }
  // ---- Engine: bell nozzles with a hot inner ring; intake scoops on the skin from 3; stabiliser fins and extra rings at 5
  J.fk = 1 + k.e * .14;
  if (k.e >= 1) for (const n of nz) {
    const bell = mesh(kgeo('bell' + n.r, () => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(n.r * (.75 + .55 * t * t), t * .06)) } return new THREE.LatheGeometry(pts, 18).rotateX(PI / 2) }), M0.metal, g, n.p.x, n.p.y, n.p.z - .02);
    M0.metal.side = THREE.DoubleSide; glow(ring(n.r * .82, .004, M0.glow, n.p.x, n.p.y, n.p.z - .015));
    if (k.e >= 5) glow(ring(n.r * 1.15, .003, M0.glowS, n.p.x, n.p.y, n.p.z + .035)) }
  if (k.e >= 3) for (const s of [-1, 1]) { const G0 = onHull(s * sideX * .9, -.15, true, .001); if (G0) { const sc = mesh(kgeo('scoop', () => { const sh = new THREE.Shape(); sh.moveTo(-.014, 0); sh.lineTo(.014, 0); sh.lineTo(.01, .06); sh.lineTo(-.01, .06); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: false }).rotateX(PI / 2).translate(0, .012, -.03) }), M0.plate, G0); glow(box(.02, .004, .002, M0.glowS, 0, .006, -.031, G0)) } }
  if (k.e >= 5) for (const s of [-1, 1]) { const G0 = onHull(s * sideX * .6, .3, true, .001, 0); if (G0) { const f = mesh(plateGeo(.004, .06, .03), M0.plate, G0); f.rotation.z = s * .35; f.position.y = .0 } }
  // ---- Primary weapon pods, hung on struts from the underside; each gun has its own look; a second pair from level 4
  const pc = k.pl >= 4 ? 2 : 1;
  for (let i = 0; i < pc; i++) for (const s of [-1, 1]) {
    const f = .38 + i * .17, x = s * tw * f, zb = J.alien ? .02 + f * .08 : tz - .06, sB = surf(x, zb, false), y0 = sB ? sB.p.y : F.bot, y = y0 - .022;
    box(.004, .02, .03, M0.dark, x, y0 - .009, zb + .01);
    const P = new THREE.Group(); put(P, x, y, zb);
    if (k.p === 'laser') { cyl(.012, .016, .1, M0.plate, 0, 0, 0, 12, P); cyl(.005, .006, .12, M0.metal, 0, 0, -.1, 10, P); glow(cyl(.009, .009, .004, M0.glow, 0, 0, -.16, 14, P));
      for (let j = 0; j < 3; j++) cyl(.016, .016, .004, M0.dark, 0, 0, -.02 + j * .02, 12, P) }
    else if (k.p === 'scatter') { cyl(.015, .015, .08, M0.plate, 0, 0, 0, 12, P); const R = new THREE.Group(); put(R, 0, 0, -.07, P);
      for (let j = 0; j < 5; j++) { const a = j * TAU / 5; cyl(.0035, .0035, .08, M0.metal, M.cos(a) * .009, M.sin(a) * .009, 0, 6, R) } spin(R, 'z', 2, 9) }
    else if (k.p === 'plasma') { cyl(.011, .014, .09, M0.plate, 0, 0, .02, 12, P); const C = new THREE.Group(); put(C, 0, 0, -.06, P); glow(ball(.013, M0.glow, 0, 0, 0, C));
      const r1 = glow(ring(.02, .0025, M0.glowS, 0, 0, 0, C)), r2 = glow(ring(.02, .0025, M0.glowS, 0, 0, 0, C)); r2.rotation.y = PI / 2; spin(C, 'x', 2.5); spin(r1, 'y', 4) }
    else { cyl(.011, .013, .1, M0.plate, 0, 0, 0, 12, P);
      for (const b of [-.0055, .0055]) cyl(.0034, .0034, .1, M0.metal, b, 0, -.09, 8, P);
      for (let j = 0; j < 1 + M.min(3, k.pl >> 1); j++) glow(ring(.011, .0022, M0.glowS, 0, 0, -.06 - j * .018, P)) }
  }
  // ---- Secondary: missiles on an under-wing rail, a hex rocket pod, or a finned bomb on the belly
  const under = (x, z, drop) => { const sB = surf(x, z, false), y0 = sB ? sB.p.y : F.bot; box(.004, drop, .03, M0.dark, x, y0 - drop / 2, z + .01); return y0 - drop };
  if (k.sec === 'homing') for (const s of [-1, 1]) { const n = M.min(3, 1 + (k.sl >> 1)), x0 = s * tw * .66, z = J.alien ? .1 : tz + .02, y = under(x0, z, .014) - .008;
    box(.012 + n * .012, .004, .14, M0.dark, x0, y + .006, z);
    for (let i = 0; i < n; i++) { const x = x0 + (i - (n - 1) / 2) * .016, G0 = new THREE.Group(); put(G0, x, y, z);
      cyl(.0055, .0055, .11, M0.ord, 0, 0, 0, 8, G0); cone(.0055, .03, M0.red, 0, 0, -.07, G0);
      for (let j = 0; j < 4; j++) { const fn = mesh(kgeo('fin', () => new THREE.BoxGeometry(.012, .001, .018)), M0.dark, G0, 0, 0, .045); fn.rotation.z = j * PI / 4 } } }
  if (k.sec === 'rockets') for (const s of [-1, 1]) { const x = s * tw * .66, z = J.alien ? .1 : tz + .02, y = under(x, z, .016) - .018;
    cyl(.02, .02, .1, M0.plate, x, y, z, 6); cyl(.016, .016, .003, M0.dark, x, y, z - .051, 6); for (let j = 0; j < (k.sl >= 3 ? 7 : 4); j++) { const a = j * TAU / 6; cyl(.0035, .0035, .004, M0.red, x + (j ? M.cos(a) * .01 : 0), y + (j ? M.sin(a) * .01 : 0), z - .053, 6) } }
  if (k.sec === 'bombs') { const y = under(0, .04, .01) - .02, B = new THREE.Group(); put(B, 0, y, .04);
    mesh(kgeo('bomb' + k.sl, () => new THREE.CapsuleGeometry(.02, .07 + k.sl * .01, 4, 12).rotateX(PI / 2)), M0.ord, B);
    glow(ring(.0205, .002, M0.glowS, 0, 0, -.02, B)); for (let j = 0; j < 4; j++) { const fn = mesh(kgeo('bfin', () => new THREE.BoxGeometry(.03, .002, .025)), M0.dark, B, 0, 0, .06); fn.rotation.z = j * PI / 4 } }
  // ---- Support, on the back: a spinning halo generator, a turning salvage dish, a nanite canister, or drone clamps
  const back = onHull(0, .24, true, .002);
  if (back && k.u === 'barrier') { cyl(.004, .006, .03, M0.metal, 0, .015, 0, 8, back).rotation.x = 0; const H = new THREE.Group(); put(H, 0, .036, 0, back); glow(ring(.03, .004, M0.glow, 0, 0, 0, H)); glow(ring(.022, .002, M0.glowS, 0, 0, 0, H)).rotation.y = PI / 2; spin(H, 'y', 1.2) }
  if (back && k.u === 'magnet') { const D = new THREE.Group(); put(D, 0, .016, 0, back); const d = mesh(kgeo('dish', () => new THREE.ConeGeometry(.03, .014, 18, 1, true)), M0.metal, D); d.rotation.x = PI; glow(ball(.005, M0.glow, 0, .012, 0, D)); spin(D, 'y', .9) }
  if (back && k.u === 'nanites') { mesh(kgeo('can', () => new THREE.CapsuleGeometry(.012, .035, 4, 10).rotateX(PI / 2)), M0.glass, back, 0, .014, 0); for (const z of [-.025, .025]) cyl(.014, .014, .006, M0.plate, 0, .014, z, 10, back); J.anim.push({ k: 'pulse', mat: M0.glass, ph: 0, base: .9 }) }
  if (lk && S.asc && S.asc[lk.ship]) { const A = new THREE.Group(); put(A, 0, top + .06, .05); for (let i = 0; i < 4; i++) { const a = i * PI / 2, sh = glow(mesh(kgeo('shard', () => new THREE.OctahedronGeometry(.012).scale(1, 2.2, 1)), M0.glow, A, M.cos(a) * .07, 0, M.sin(a) * .07)) } glow(ring(.075, .0025, M0.glowS, 0, 0, 0, A)).rotation.x = PI / 2; spin(A, 'y', .8) }
  if (k.u === 'drones') for (const s of [-1, 1]) { const G0 = onHull(s * tw * .5, J.alien ? .12 : tz + .05, true, .002); if (G0) { mesh(plateGeo(.02, .04, .006), M0.dark, G0); glow(ball(.004, M0.glow, 0, .01, -.016, G0)) } }
  kitWeld(g, J); m.add(g);
}
// 0.16.1 (Jacob: "small performance stutters on my phone during combat"): the kit was up to ~150 separate little meshes,
// each drawn twice (picture and shadow), about two thirds of a boss fight's draw calls. Every piece that doesn't spin
// or pulse is now welded into one mesh per material when the kit is built.
function kitWeld(g, J) {
  const live = new Set(); for (const a of J.anim) { if (a.o) a.o.traverse(o => live.add(o)); }
  const pulse = new Set(J.anim.filter(a => a.mat).map(a => a.mat));
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map();
  g.traverse(o => { if (!o.isMesh || live.has(o) || Array.isArray(o.material) || pulse.has(o.material) || o.material.isShaderMaterial) return;
    const k = o.material; if (!by.has(k)) by.set(k, []); by.get(k).push(o) });
  for (const [mat, arr] of by) { if (arr.length < 2) continue;
    const gs = arr.map(o => { let q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const a of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(a)) q.deleteAttribute(a);
      if (!q.attributes.uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
      if (!q.attributes.normal) q.computeVertexNormals(); q.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); return q });
    let geo = null; try { geo = mergeGeometries(gs, false) } catch (e) { geo = null } if (!geo) continue;
    const w = new THREE.Mesh(geo, mat); w.castShadow = !arr.every(o => o.userData.noFlash); w.receiveShadow = true; if (arr.some(o => o.userData.noFlash)) w.userData.noFlash = true; w.name = 'kitWeld';
    for (const o of arr) o.parent.remove(o); g.add(w) }
  // empty holder groups left behind are dropped too
  const empty = []; g.traverse(o => { if (o !== g && o.isGroup && !o.children.length && !live.has(o)) empty.push(o) }); for (const o of empty) o.parent && o.parent.remove(o);
}
// module animation: spinning rings and rotors (faster while firing), pulsing reactor cells
function kitAnim(J, dt, firing) {
  if (!J.anim) return; const t = (J.at = (J.at || 0) + dt);
  for (const a of J.anim) {
    if (a.k === 'spin') a.o.rotation[a.ax] += a.sp * dt * (firing && a.fire ? a.fire : 1);
    else a.mat.emissiveIntensity = a.base * (.55 + .45 * (.5 + .5 * M.sin(t * 5 - a.ph)));
  }
}

// ================= the look: paint, finish, glow, trim, trail =================
// Paint is mixed into the model's own textures in the shader (texture detail and panel lines survive), finish sets
// roughness and metalness, glow recolours every light on the ship (engines, its own emissive parts, the modules, the
// pulse bolts), trim colours the module plates, and the trail is drawn behind the engines in flight.
function lookOf(k) { const d = { paint: 'stock', fin: 'stock', pat: 'none', glow: 'ship', trim: 'gun', trail: 'none' }; return Object.assign(d, (S.look && S.look[k]) || {}, { ship: k }) }
function lookItem(cat, key) { if (typeof key === 'string' && /^x[0-9a-f]{6}$/.test(key)) return { k: key, n: 'Custom', c: parseInt(key.slice(1), 16), mix: .92 }; return (LOOKS[cat] || []).find(i => i.k === key) || LOOKS[cat][0] }
function lookCol(cat, key, L) {
  const it = lookItem(cat, key);
  if (cat === 'glow' && it.k === 'ship') { const J = JETS[L.ship], A = J && ALIEN[J.spr]; return A ? A.glow : 0x46c8ff }
  if (cat === 'trim' && it.k === 'hull') { const p = lookItem('paint', L.paint); return p.c ?? 0x3b434b }
  return it.c;
}
function lookSig(L) { return [L.paint, L.fin, L.pat, L.glow, L.trim, L.trail].join(',') }
function applyLook(inner, L) {
  const J = inner.userData.jet; if (!J || !J.alien) return; J.look = L;
  const paint = lookItem('paint', L.paint), fin = lookItem('fin', L.fin), pat = lookItem('pat', L.pat), gc = new THREE.Color(lookCol('glow', L.glow, L));
  const sec = new THREE.Color(lookCol('trim', L.trim, L) ?? 0x3b434b), recolour = paint.c != null || pat.k !== 'none';
  inner.children[0].traverse(o => {
    if (!o.isMesh || o.userData.noFlash || (J.kit && isKid(J.kit, o))) return;
    if (!o.userData.m0) o.userData.m0 = o.material;
    const src = [].concat(o.userData.m0), out = src.map(m0 => {
      const m = m0.clone();
      if (m.color && m.opacity > .95 && recolour) {
        const pc = paint.c != null ? new THREE.Color(paint.c) : null, mx = paint.mix ?? .72;
        if (!m.map && pat.k !== 'none' && o.geometry.attributes.uv) { m.map = solidTex(m.color); m.color = new THREE.Color(1, 1, 1) } // plain parts (the Hornet) get a texture of their own colour so patterns can paint them (Jacob: "shaders dont work on hornet")
        if (m.map) { const r = shaderMap(m.map, pc, mx, pat, sec, L); m.map = r.map; if (r.glow) { m.emissiveMap = r.glow; m.emissive = gc.clone(); m.emissiveIntensity = 2.2 } }
        else if (pc) { const l = m.color.r * .3 + m.color.g * .59 + m.color.b * .11; m.color.lerp(pc.clone().multiplyScalar(M.min(1.2, .55 + l * .6)), mx) }
        if ('metalness' in m && fin.r == null) { m.metalness = M.min(m.metalness, pat.met ?? .4); if (m.metalnessMap) m.metalnessMap = null }
      }
      if (fin.r != null && 'roughness' in m) { m.roughness = fin.r; m.metalness = fin.m; m.envMapIntensity = fin.env ?? .45; if (fin.dk && m.color) m.color.multiplyScalar(fin.dk) }
      if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > .15 || m.emissiveMap)) { m.emissive.copy(gc) }
      return m });
    o.material = Array.isArray(o.userData.m0) ? out : out[0];
  });
  const FM = flameMatFor(gc.getHex()); for (const f of J.flames) f.material = FM;
  J.glowCol = gc;
}
// ---- shaders (Destiny-style patterns), baked into a copy of the hull texture in its own UV space ----
// Each pattern returns a mix toward the second colour (the trim colour), an optional dark tone, and an optional glow
// mask that becomes an emissive map in the ship's glow colour. Patterns are deterministic, so a ship always looks
// the same.
const hsh = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
function pnoise(x, y) { const xi = M.floor(x), yi = M.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hsh(xi, yi), b = hsh(xi + 1, yi), c = hsh(xi, yi + 1), d = hsh(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
const pfbm = (x, y) => pnoise(x, y) * .55 + pnoise(x * 2.1, y * 2.1) * .3 + pnoise(x * 4.3, y * 4.3) * .15;
// returns [mixToSecond 0..1, dark 0..1, glow 0..1]
const PAT = {
  splinter: (u, v) => { const a = pfbm(u * 7, v * 7), q = a > .56 ? 1 : 0, w = pfbm(u * 7 + 9, v * 7 - 4) > .6 ? 1 : 0; return [q, w * (1 - q) * .7, 0] },
  digital: (u, v) => { const g = 140, bx = M.floor(u * g), by = M.floor(v * g), n = pfbm(bx / 18, by / 18); return [n > .55 ? 1 : 0, n < .38 ? .7 : 0, 0] },
  tiger: (u, v) => { const s = M.sin(u * 60 + pfbm(u * 6, v * 6) * 9 + v * 8); return [s > .45 ? 1 : 0, 0, 0] },
  carbon: (u, v) => { const g = 220, x = u * g, y = v * g, cx = M.floor(x), cy = M.floor(y), w = (cx + cy) % 2, f = w ? x - cx : y - cy; return [0, .35 + .4 * M.abs(M.sin(f * PI)) * (w ? 1 : .7), 0] },
  hex: (u, v) => { const s = 70, x = u * s * 1.1547, y = v * s + (M.floor(x) % 2) * .5, fx = M.abs(x - M.round(x)), fy = M.abs(y - M.round(y)), e = M.min(fx * 1.6, fy); return [e < .07 ? 1 : 0, e < .16 ? .25 : 0, 0] },
  marble: (u, v) => { const t = M.abs(M.sin((u + v) * 22 + pfbm(u * 9, v * 9) * 10)); return [t < .08 ? 1 : t < .2 ? .35 : 0, pfbm(u * 30, v * 30) * .25, 0] },
  chevron: (u, v) => { const t = (v * 26 + M.abs((u * 26 % 2) - 1) * 1.6) % 2; return [t < .55 ? 1 : 0, 0, 0] },
  worn: (u, v) => { const n = pfbm(u * 18, v * 18), s = pnoise(u * 400, v * 6) > .93 ? 1 : 0; return [0, 0, 0, n > .62 || s ? 1 : 0] }, // [3] = bare metal
  fade: (u, v) => [M.min(1, M.max(0, (v - .25) * 2 + (pfbm(u * 5, v * 5) - .5) * .4)), 0, 0],
  circuit: (u, v) => { const g = 90, x = u * g, y = v * g, cx = M.floor(x), cy = M.floor(y), h = hsh(cx, cy), fx = x - cx, fy = y - cy;
    const lineH = h < .35 && M.abs(fy - .5) < .1, lineV = h > .65 && M.abs(fx - .5) < .1, node = h > .93 && (fx - .5) ** 2 + (fy - .5) ** 2 < .06; return [0, lineH || lineV || node ? .4 : 0, lineH || lineV || node ? 1 : 0] },
  // achievement shaders
  untouched: (u, v) => { const t = M.abs(((u + v * .3) * 40) % 1 - .5); return [0, .15, t < .03 ? 1 : 0] },
  overload: (u, v) => { const n = pfbm(u * 9, v * 9), t = M.abs(n - .5); return [0, .45, t < .025 ? 1 : 0] },
  sovereign: (u, v) => { const a = M.abs(((u + v) * 24) % 1 - .5), b = M.abs(((u - v) * 24 + 10) % 1 - .5), l = M.min(a, b); return [l < .06 ? 1 : 0, l < .1 ? .2 : 0, l < .02 ? 1 : 0] },
  shepherd: (u, v) => { const t = M.sin(v * 70 + pfbm(u * 4, v * 4) * 12); return [t > .8 ? .7 : 0, 0, t > .97 ? 1 : 0] },
  fracture: (u, v) => { const g = 14, x = u * g, y = v * g, cx = M.floor(x), cy = M.floor(y); let d1 = 9, d2 = 9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const px = cx + i + hsh(cx + i, cy + j), py = cy + j + hsh(cy + j + 7, cx + i), d = (x - px) ** 2 + (y - py) ** 2; if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d } const e = M.sqrt(d2) - M.sqrt(d1); return [e < .06 ? 1 : 0, .3, e < .03 ? 1 : 0] },
  gilded: (u, v) => { const n = pnoise(u * 160, v * 160); return [n > .82 ? 1 : 0, 0, 0] },
  runes: (u, v) => { const g = 36, x = u * g, y = v * g, cx = M.floor(x), cy = M.floor(y), fx = x - cx - .5, fy = y - cy - .5, h = hsh(cx, cy); if (h < .6) return [0, 0, 0];
    const k = (h * 97 | 0) % 4, r = M.hypot(fx, fy), on = k === 0 ? M.abs(r - .3) < .04 : k === 1 ? M.abs(fx) < .04 && M.abs(fy) < .32 || M.abs(fy - .2) < .04 && M.abs(fx) < .25 : k === 2 ? M.abs(fy - fx * .8) < .05 && r < .35 : M.abs(r - .22) < .035 || M.abs(fy) < .03 && M.abs(fx) < .32; return [0, on ? .3 : 0, on ? 1 : 0] },
};
const PMAP = {};
const SOLIDT = {}; function solidTex(c) { const h = c.getHexString(); if (SOLIDT[h]) return SOLIDT[h]; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#' + c.clone().convertLinearToSRGB().getHexString(); x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return SOLIDT[h] = t }
function shaderMap(tex, pc, mx, pat, sec, L) {
  const id = tex.uuid + '|' + (pc ? pc.getHex() : 'o') + '|' + pat.k + '|' + sec.getHex(); if (PMAP[id]) return PMAP[id];
  const img = tex.image; if (!img || !img.width) return { map: tex };
  const W = M.min(img.width, 1024), H = M.min(img.height, 1024), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H); const d = x.getImageData(0, 0, W, H), a = d.data;
  const lin = v => (v / 255) ** 2.2, srgb = v => M.round(255 * M.min(1, M.max(0, v)) ** (1 / 2.2));
  let avg = 0, n = 0; for (let i = 0; i < a.length; i += 64) { avg += lin(a[i]) * .3 + lin(a[i + 1]) * .59 + lin(a[i + 2]) * .11; n++ } avg = M.max(.02, avg / n);
  const f = PAT[pat.k], gc = f && pat.glow ? document.createElement('canvas') : null; let gd = null;
  if (gc) { gc.width = W; gc.height = H; gd = gc.getContext('2d').createImageData(W, H) }
  for (let py = 0, i = 0; py < H; py++) for (let px = 0; px < W; px++, i += 4) {
    let r = lin(a[i]), g = lin(a[i + 1]), b = lin(a[i + 2]); const l = .42 + .38 * M.min(1.8, M.sqrt((r * .3 + g * .59 + b * .11) / avg));
    // detail is kept relative to the texture's own average brightness, so a light paint also works on a dark hull
    if (pc) { r += (pc.r * l - r) * mx; g += (pc.g * l - g) * mx; b += (pc.b * l - b) * mx }
    if (f) { const p = f(px / W, py / H); if (p[0]) { const k = p[0] * .9; r += (sec.r * l - r) * k; g += (sec.g * l - g) * k; b += (sec.b * l - b) * k }
      if (p[1]) { const k = 1 - p[1] * .75; r *= k; g *= k; b *= k }
      if (p[3]) { const m = .55 * l; r = r * .3 + m; g = g * .3 + m; b = b * .3 + m * 1.05 }
      if (gd && p[2]) { const o = i; gd.data[o] = gd.data[o + 1] = gd.data[o + 2] = 255 * p[2]; gd.data[o + 3] = 255 } else if (gd) gd.data[i + 3] = 255 }
    a[i] = srgb(r); a[i + 1] = srgb(g); a[i + 2] = srgb(b) }
  x.putImageData(d, 0, 0);
  const mk = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = tex.colorSpace; t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.channel = tex.channel; t.anisotropy = 4; return t };
  let glow = null; if (gc) { gc.getContext('2d').putImageData(gd, 0, 0); glow = mk(gc); glow.colorSpace = THREE.SRGBColorSpace }
  return PMAP[id] = { map: mk(c), glow };
}
// a small swatch of a shader for the shop, drawn with the same pattern function
function shaderSwatch(k, c1, c2, glow) {
  const f = PAT[k], S0 = 48, c = document.createElement('canvas'); c.width = c.height = S0; const x = c.getContext('2d'), d = x.createImageData(S0, S0);
  const A = new THREE.Color(c1), B = new THREE.Color(c2), G = new THREE.Color(glow);
  for (let py = 0, i = 0; py < S0; py++) for (let px = 0; px < S0; px++, i += 4) { let r = A.r, g = A.g, b = A.b;
    if (f) { const p = f(px / S0 * .25, py / S0 * .25); if (p[0]) { r += (B.r - r) * p[0]; g += (B.g - g) * p[0]; b += (B.b - b) * p[0] } if (p[1]) { const q = 1 - p[1] * .75; r *= q; g *= q; b *= q } if (p[3]) { r = r * .3 + .5; g = g * .3 + .5; b = b * .3 + .52 } if (p[2]) { r = G.r; g = G.g; b = G.b } }
    d.data[i] = r * 255; d.data[i + 1] = g * 255; d.data[i + 2] = b * 255; d.data[i + 3] = 255 }
  x.putImageData(d, 0, 0); return c.toDataURL();
}
function isKid(par, o) { for (let p = o; p; p = p.parent) if (p === par) return true; return false }
// the player's ship, wingmen and the hangar all build through here so they always match
function shipBuild(key, kit, L) { const m = jetMesh(key), lk = L || lookOf(key); applyLook(m, lk); if (kit) addKit(m, kit, lk); return m }
