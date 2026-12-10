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
  const U = { uC1: { value: new THREE.Color(camo ? camo[0] : hex) }, uC2: { value: new THREE.Color(camo ? camo[1] : hex) }, uC3: { value: new THREE.Color(camo ? camo[2] : hex) }, uCamo: { value: camo ? 1 : 0 }, uSeam: { value: opt.seam ?? 1 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vJP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vJP = position;');
    sh.fragmentShader = 'varying vec3 vJP;\nuniform vec3 uC1, uC2, uC3; uniform float uCamo, uSeam;\n' + JET_GLSL_NOISE +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  vec3 jp = vJP * 18.;
  if (uCamo > .5) { float c = jfbm(jp * .22 + 3.1); diffuseColor.rgb = c < .45 ? uC1 : c < .6 ? uC2 : uC3; }
  // panel seams: straight lines along and across the airframe, broken every few panels
  vec2 g = vec2(vJP.z * 22., vJP.x * 30. + floor(vJP.z * 22.) * .5);
  vec2 d = abs(fract(g) - .5); float seam = smoothstep(.47, .5, max(d.x, d.y * .9));
  float rivet = smoothstep(.43, .5, d.x) * step(.6, fract(vJP.x * 90.)) * .4;
  float grime = mix(.86, 1.04, jfbm(jp * 1.7));
  diffuseColor.rgb *= grime * (1. - .42 * seam * uSeam) * (1. - .12 * rivet * uSeam);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor * mix(.85, 1.25, jfbm(vJP * 30.)), .05, 1.);');
  };
  m.customProgramCacheKey = () => 'jetpaint';
  return m;
}
const FLAMEMAT = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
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
    J3[k] = { root, nozzles, tip, fus };
  }));
}

// ================= alien craft (the player's ships) =================
// The player is an alien scout fighting Earth's air forces, so the player flies Sketchfab sci-fi craft (credits in
// CREDITS.md) while the enemies stay real Earth jets. Each model is centred, turned nose to -z and scaled to length 1
// so it fits the same pipeline as the jets (flames, wingtip vapour, kit), keeping its own textures.
const ALIEN = { silverwing: { flip: 1, glow: 0x46c8ff }, vtolglider: { flip: 0, glow: 0x9cff6a }, deathrow: { flip: 1, glow: 0xff9a3c }, sonicwing: { flip: 1, glow: 0xb07bff } };
async function loadAliens3D() {
  await Promise.all(Object.keys(ALIEN).map(async k => {
    const raw = await loadGlb('models/st/' + k + '.glb'); raw.updateMatrixWorld(true);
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
    nozzles = L && R ? [L, R] : [{ p: V3(0, 0, .48), r: .05 }];
    J3[k] = { root, nozzles, tip, fus, keep: 1, alien: 1, glow: ALIEN[k].glow };
  }));
}
// a jet ready to fly: nose toward +z (the game's ship convention), length len
function jet3D(key, len, scheme) {
  const J = J3[key], P0 = JPAINT[scheme || JSCHEME[key]] || JPAINT[Object.keys(JPAINT)[0]];
  const mats = { main: jetPaintMat(P0[0], P0[3]), sec: jetPaintMat(P0[1], null), acc: jetPaintMat(P0[2], null),
    glass: new THREE.MeshStandardMaterial({ color: 0x1b2733, roughness: .22, metalness: .2, envMapIntensity: 1.6 }), // not glassier: a sharper sun glint overflows the half-float buffer and bloom turns it into black squares
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: .55, metalness: .75 }) };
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
  inner.userData.jet = { key, len, parts, flames, tip: J.tip, fus: J.fus, alien: J.alien, nozzles: J.nozzles, mats, thr: .5, vap: 0 };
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

// ================= physical upgrades (the jet's kit) =================
// Every upgrade and equipped weapon shows on the airframe. Model space: nose toward -z, length 1, wingtip at J.tip.
const KITM = {};
function kitMats() {
  if (KITM.plate) return KITM;
  KITM.plate = new THREE.MeshStandardMaterial({ color: 0x3b434b, roughness: .5, metalness: .8 });
  KITM.metal = new THREE.MeshStandardMaterial({ color: 0x8d969e, roughness: .35, metalness: .9 });
  KITM.blue = new THREE.MeshStandardMaterial({ color: 0x0b2236, emissive: 0x2fa8ff, emissiveIntensity: 1.6, roughness: .3 });
  KITM.amber = new THREE.MeshStandardMaterial({ color: 0x2a1a05, emissive: 0xffb000, emissiveIntensity: 1.4, roughness: .3 });
  KITM.green = new THREE.MeshStandardMaterial({ color: 0x0c2410, emissive: 0x55ff8a, emissiveIntensity: 1.3, roughness: .3 });
  KITM.ord = new THREE.MeshStandardMaterial({ color: 0x6d6a5c, roughness: .55, metalness: .35 });
  KITM.red = new THREE.MeshStandardMaterial({ color: 0x7a1d14, roughness: .5, metalness: .2 });
  return KITM;
}
function kitOf(jetKey) {
  const up = (S.jets && S.jets[jetKey]) || { a: 0, s: 0, e: 0, r: 0 };
  const mine = jetKey === S.jet;
  return { a: up.a | 0, s: up.s | 0, e: up.e | 0, r: up.r | 0, p: mine ? S.eq.p : 'vulcan', pl: mine ? (S.arms[S.eq.p] || 1) : 1, sec: mine ? S.eq.s : null, sl: mine && S.eq.s ? (S.arms[S.eq.s] || 1) : 0, u: mine ? S.eq.u : null };
}
function kitSig(k) { return [k.a, k.s, k.e, k.r, k.p, k.pl, k.sec, k.sl, k.u].join(',') }
function addKit(inner, k) {
  const J = inner.userData.jet; if (!J) return; const m = inner.children[0], M0 = kitMats();
  if (J.kit) { m.remove(J.kit); J.kit = null }
  const g = new THREE.Group(); g.name = 'kit'; J.kit = g; J.glow = [];
  const tw = J.tip.x, tz = J.tip.z, ty = J.tip.y || 0, F = J.fus || { top: .02, bot: -.1, side: .08 }, nz = J.nozzles;
  const top = F.top, mid = (F.top + F.bot) / 2, wy = J.alien ? F.bot - .004 : ty - .014; // under the wing (jets) or the hull (alien craft)
  // jets: a little forward on swept wings, further in toward the root; alien craft (flying wings, odd shapes): hung under the middle of the hull
  const wz = s => J.alien ? .02 + s * .1 : tz - .1 + (1 - s) * .12;
  const box = (w, h, d, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
  const cyl = (r, l, mat, x, y, z, seg = 10) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg).rotateX(PI / 2), mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o };
  const ball = (r, mat, x, y, z) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat); o.position.set(x, y, z); g.add(o); return o };
  const glow = o => { o.userData.noFlash = true; J.glow.push(o); return o };
  // Armour: plates along the fuselage sides, then over the wing roots, then a nose plate
  if (k.a >= 1) for (const s of [-1, 1]) box(.014, .028, .2 + k.a * .025, M0.plate, s * (F.side * .78), mid + .01, .0);
  if (k.a >= 3) for (const s of [-1, 1]) box(tw * .22, .01, .06, M0.plate, s * (F.side + tw * .12), ty + .006, wz(.35) + .04);
  if (k.a >= 5) for (const s of [-1, 1]) box(.01, .02, .09, M0.plate, s * F.side * .5, mid - .005, -.22);
  // Shield: glowing emitters on the wingtips, a dorsal node from level 3
  if (k.s >= 1) for (const s of [-1, 1]) { cyl(.011, .08, M0.metal, s * tw * .97, ty, tz - .02); glow(ball(.011 + k.s * .0025, M0.blue, s * tw * .97, ty, tz - .065)) }
  if (k.s >= 3) glow(ball(.014 + k.s * .002, M0.blue, 0, top + .008, .12));
  // Engine: nozzle rings, intake scoops from level 3; the burner flame grows with level
  J.fk = 1 + k.e * .14;
  if (k.e >= 1) for (const n of nz) { const t = new THREE.Mesh(new THREE.TorusGeometry(n.r * .98, .005 + k.e * .001, 6, 16), M0.metal); t.position.copy(n.p); g.add(t) }
  if (k.e >= 3) for (const s of [-1, 1]) box(.022, .022, .09, M0.plate, s * (F.side * .9), F.bot + .02, -.1);
  // Reactor: a glowing spine strip, side vents from level 4
  if (k.r >= 1) glow(box(.01, .006, .1 + k.r * .035, M0.amber, 0, top + .002, .02));
  if (k.r >= 4) for (const s of [-1, 1]) glow(box(.006, .016, .05, M0.amber, s * F.side * .8, mid + .026, .17));
  // Primary gun pods under the wings: a second pair from level 4; heavier glowing pods for laser and plasma
  const pod = k.p === 'plasma' || k.p === 'laser', pc = k.pl >= 4 ? 2 : 1;
  for (let i = 0; i < pc; i++) for (const s of [-1, 1]) {
    const f = .42 + i * .16, x = s * tw * f * (J.alien ? .55 : 1), z = wz(f), y = wy - .01;
    cyl(pod ? .014 : .01, .17, M0.metal, x, y, z);
    if (pod) glow(ball(.012, k.p === 'plasma' ? M0.blue : M0.amber, x, y, z - .09));
    else for (const b of [-.005, .005]) cyl(.0035, .06, M0.plate, x + b, y, z - .11, 6);
  }
  // Secondary: missile rails or rocket pods further out, or a bomb under the belly
  if (k.sec === 'homing' || k.sec === 'rockets') {
    const n = k.sl >= 3 ? 2 : 1;
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const f = .7 + i * .12, x = s * tw * f * (J.alien ? .55 : 1), z = wz(f) + .02, y = wy - .012;
      if (k.sec === 'homing') { cyl(.008, .13, M0.ord, x, y, z); const c = new THREE.Mesh(new THREE.ConeGeometry(.008, .035, 8).rotateX(-PI / 2), M0.red); c.position.set(x, y, z - .082); g.add(c) }
      else { cyl(.017, .1, M0.ord, x, y, z); for (const b of [-1, 1]) cyl(.005, .01, M0.plate, x + b * .007, y, z - .055, 6) }
    }
  }
  if (k.sec === 'bombs') { const b = new THREE.Mesh(new THREE.CapsuleGeometry(.022, .08 + k.sl * .01, 4, 10).rotateX(PI / 2), M0.ord); b.position.set(0, F.bot - .02, .04); b.castShadow = true; g.add(b) }
  // Support: a barrier ring, a salvage dish or a nanite pod on the spine
  if (k.u === 'barrier') { const t = new THREE.Mesh(new THREE.TorusGeometry(.032, .005, 6, 18), M0.blue); t.rotation.x = PI / 2; t.position.set(0, top + .004, .2); g.add(glow(t)) }
  if (k.u === 'magnet') { const d = new THREE.Mesh(new THREE.ConeGeometry(.026, .018, 12, 1, true), M0.metal); d.position.set(0, top + .01, .18); g.add(d) }
  if (k.u === 'nanites') glow(box(.026, .014, .045, M0.green, 0, top + .004, .2));
  m.add(g);
}
