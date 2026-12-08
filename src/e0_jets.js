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
const FLAMEGEO = new THREE.ConeGeometry(.5, 1, 12, 1, true).rotateX(-PI / 2).translate(0, 0, .5); // tip toward +z (behind a nose-forward jet)
async function loadJets3D() {
  await Promise.all(Object.keys(JSCHEME).map(async k => {
    const g = await gltfL.loadAsync('models/jets/' + k + '.glb'); const root = g.scene;
    // find nozzles (dark parts at the tail) and wingtips (widest point), in model space (nose -z, length 1)
    const eng = [], tip = { x: 0, z: 0 };
    root.updateMatrixWorld(true);
    // zero-length normals (from bevelled slivers) light as NaN and bloom spreads them into black squares: fix them
    root.traverse(o => { if (!o.isMesh) return; const n = o.geometry.attributes.normal; if (!n) { o.geometry.computeVertexNormals(); return }
      for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i), z = n.getZ(i), l = M.hypot(x, y, z); if (!(l > 1e-5)) n.setXYZ(i, 0, 1, 0); else if (M.abs(l - 1) > 1e-3) n.setXYZ(i, x / l, y / l, z / l) } });
    root.traverse(o => {
      if (!o.isMesh) return; const p = o.geometry.attributes.position, v = V3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        if (o.material.name === 'dark' && v.z > .36) eng.push(v.clone());
        if (o.material.name !== 'glass' && M.abs(v.x) > tip.x) { tip.x = M.abs(v.x); tip.z = v.z }
      }
    });
    const side = s => { const a = eng.filter(v => s ? (s > 0 ? v.x > .012 : v.x < -.012) : true); if (!a.length) return null; const c = V3(); let zmax = -9; for (const v of a) { c.add(v); zmax = M.max(zmax, v.z) } c.multiplyScalar(1 / a.length); c.z = zmax; const r = M.max(...a.map(v => M.hypot(v.x - c.x, v.y - c.y))); return { p: c, r } };
    const L = side(-1), R = side(1);
    const nozzles = L && R && M.abs(L.p.x - R.p.x) > .05 ? [L, R] : [side(0) || { p: V3(0, 0, .5), r: .03 }];
    J3[k] = { root, nozzles, tip };
  }));
}
// a jet ready to fly: nose toward +z (the game's ship convention), length len
function jet3D(key, len, scheme) {
  const J = J3[key], P0 = JPAINT[scheme || JSCHEME[key]];
  const mats = { main: jetPaintMat(P0[0], P0[3]), sec: jetPaintMat(P0[1], null), acc: jetPaintMat(P0[2], null),
    glass: new THREE.MeshStandardMaterial({ color: 0x1b2733, roughness: .22, metalness: .2, envMapIntensity: 1.6 }), // not glassier: a sharper sun glint overflows the half-float buffer and bloom turns it into black squares
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: .55, metalness: .75 }) };
  const m = J.root.clone(true); const parts = {};
  m.traverse(o => {
    if (o.isMesh) { o.material = mats[o.material.name] || mats.main; o.castShadow = true; o.receiveShadow = true }
    if (/^(flap|stab)_[LR]$|^rudder$/.test(o.name)) parts[o.name] = o;
  });
  m.rotation.y = PI; m.scale.setScalar(len);
  const flames = [];
  for (const n of J.nozzles) {
    const f = new THREE.Mesh(FLAMEGEO, FLAMEMAT); f.userData.noFlash = true; f.position.copy(n.p); f.scale.set(n.r * 1.7, n.r * 1.7, .2); f.renderOrder = 5; m.add(f); flames.push(f);
    const g = new THREE.Mesh(FLAMEGEO, FLAMEMAT); g.userData.noFlash = true; g.position.copy(n.p); g.scale.set(n.r * .9, n.r * .9, .12); g.renderOrder = 6; m.add(g); flames.push(g);
  }
  const inner = new THREE.Group(); inner.add(m);
  inner.userData.jet = { key, len, parts, flames, tip: J.tip, nozzles: J.nozzles, mats, thr: .5, vap: 0 };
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
  for (let i = 0; i < J.flames.length; i++) { const f = J.flames[i]; f.scale.z = (i % 2 ? .1 : .18) * (.4 + J.thr) * fl; f.visible = J.thr > .05 }
}
// wingtip vapour: thin white streaks off the tips when the jet banks hard or boosts
function jetVapour(inner, x, y, z, amt) {
  const J = inner.userData.jet; if (!J || amt < .05) return;
  const s = J.len, tx = J.tip.x * s, tz = -J.tip.z * s; // model z is flipped by the nose-forward turn
  const c = M.cos(inner.rotation.z || 0);
  for (const sd of [-1, 1]) SOFT.add({ x: x + sd * tx * c, y: y + sd * tx * M.sin(inner.rotation.z || 0) * .3, z: z + tz, vz: 6, life: .5, s0: .25, s1: .7, f0: 7, r: 1, g: 1, b: 1, a0: .45 * amt, a1: 0, gs: 1 });
}
