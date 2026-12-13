// ================= sprite layers (instanced flat quads, atlas frames) =================
function glowAtlas() {
  const S = 128, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d');
  const cell = (i, f) => { x.save(); x.translate((i % 4) * S + S / 2, M.floor(i / 4) * S + S / 2); f(); x.restore() };
  const rg = (r, stops) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, r); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g };
  cell(0, () => { x.fillStyle = rg(60, [[0, '#fff'], [.25, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(-64, -64, 128, 128) });
  cell(1, () => { x.scale(.32, 1); x.fillStyle = rg(60, [[0, '#fff'], [.45, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(-200, -64, 400, 128) });
  cell(2, () => { x.strokeStyle = '#fff'; x.lineWidth = 8; x.shadowColor = '#fff'; x.shadowBlur = 14; x.beginPath(); x.arc(0, 0, 48, 0, TAU); x.stroke() });
  cell(3, () => { x.scale(.08, 1); x.fillStyle = rg(60, [[0, '#fff'], [1, 'rgba(255,255,255,0)']]); x.fillRect(-900, -64, 1800, 128) });
  cell(4, () => { x.fillStyle = rg(60, [[0, '#fff'], [.12, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(-64, -64, 128, 128); x.fillStyle = '#fff'; for (const r of [0, PI / 2]) { x.save(); x.rotate(r); x.scale(1, .06); x.beginPath(); x.arc(0, 0, 62, 0, TAU); x.fill(); x.restore() } });
  cell(5, () => { x.fillStyle = rg(60, [[0, '#fff'], [.38, '#fff'], [.5, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]); x.fillRect(-64, -64, 128, 128) });
  cell(6, () => { x.fillStyle = rg(58, [[0, 'rgba(255,255,255,.05)'], [.8, 'rgba(255,255,255,.18)'], [.95, 'rgba(255,255,255,.85)'], [1, 'rgba(255,255,255,0)']]); x.beginPath(); x.arc(0, 0, 60, 0, TAU); x.fill() });
  cell(7, () => { for (let i = 0; i < 9; i++) { const px = rnd(-22, 22), py = rnd(-22, 22), r = rnd(22, 38); const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill() } });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
class Layer {
  constructor(max, tex, gx, gy, blend, order, depth = false, boost = 1, mode = 0) {
    this.max = max; this.n = 0; this.list = []; this.tmp = [];
    const q = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), g = new THREE.InstancedBufferGeometry();
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const A = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a };
    this.aP = A('iPos', 3); this.aS = A('iSize', 2); this.aR = A('iRot', 1); this.aF = A('iFrame', 1); this.aC = A('iCol', 4);
    g.instanceCount = 0; this.g = g;
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: depth, blending: blend,
      uniforms: { uMap: { value: tex }, uGrid: { value: new THREE.Vector2(gx, gy) }, uBoost: { value: boost }, uMode: { value: mode } },
      vertexShader: `attribute vec3 iPos; attribute vec2 iSize; attribute float iRot; attribute float iFrame; attribute vec4 iCol; uniform vec2 uGrid; varying vec2 vUv; varying vec4 vCol;
      void main(){ vec2 p = position.xz * iSize; float c = cos(iRot), s = sin(iRot); p = vec2(p.x*c - p.y*s, p.x*s + p.y*c);
        float f = floor(iFrame + .5); float cx = mod(f, uGrid.x), cy = floor(f / uGrid.x);
        vUv = (vec2(cx, uGrid.y - 1. - cy) + uv) / uGrid; vCol = iCol;
        gl_Position = projectionMatrix * viewMatrix * vec4(iPos + vec3(p.x, 0., p.y), 1.); }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uBoost, uMode; varying vec2 vUv; varying vec4 vCol; void main(){ vec4 t = texture2D(uMap, vUv);
        if (uMode > .5) gl_FragColor = vec4(mix(vCol.rgb, vec3(1.), t.g) * t.r, t.a * vCol.a); else gl_FragColor = t * vCol; // mode 1: bullet sheet (R brightness, G white-hot core, A shape)
        gl_FragColor.rgb *= uBoost; if (gl_FragColor.a < .003) discard; }`
    });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh);
  }
  add(o) { const n = this.list.length; if (n >= this.max) return null; if (this.cos && !o.must && (FXK < 1 || n > this.max * .7) && M.random() > M.min(FXK, 1 - (n - this.max * .7) / (this.max * .3))) return null; const p = Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, t: 0, s0: 1, s1: 1, sx: 1, rot: 0, vr: 0, f0: 0, fn: 1, fps: 0, r: 1, g: 1, b: 1, a0: 1, a1: 0, drag: 0, gs: 0 }, o); this.list.push(p); return p }
  update(dt) {
    const L = this.list, P = this.aP.array, Sz = this.aS.array, R = this.aR.array, F = this.aF.array, C = this.aC.array; let n = 0;
    const scroll = W.spd * dt;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt;
      if (p.t >= p.life || p.dead) { if (p.mesh) dropMiss(p); L[i] = L[L.length - 1]; L.pop(); i--; continue }
      if (p.t < 0) continue;
      const k = p.t / p.life, dr = p.drag ? M.max(0, 1 - p.drag * dt) : 1;
      p.vx *= dr; p.vz *= dr; p.vy *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt + (p.gs ? scroll : 0); p.rot += p.vr * dt;
      const s = p.s0 + (p.s1 - p.s0) * k, a = p.af ? (k < p.af ? p.a0 : p.a0 + (p.a1 - p.a0) * (k - p.af) / (1 - p.af)) : p.a0 + (p.a1 - p.a0) * k; // af: hold full alpha until that point of the life, then fade
      P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; Sz[n * 2] = s * p.sx; Sz[n * 2 + 1] = s; R[n] = p.rot;
      F[n] = p.fps ? p.f0 + M.min(p.fn - 1, M.floor(p.t * p.fps)) : p.f0; C[n * 4] = p.r; C[n * 4 + 1] = p.g; C[n * 4 + 2] = p.b; C[n * 4 + 3] = a; n++;
    }
    for (const p of this.tmp) { if (n >= this.max) break; P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; Sz[n * 2] = p.s * (p.sx || 1); Sz[n * 2 + 1] = p.s; R[n] = p.rot || 0; F[n] = p.f || 0; C[n * 4] = p.r ?? 1; C[n * 4 + 1] = p.g ?? 1; C[n * 4 + 2] = p.b ?? 1; C[n * 4 + 3] = p.a ?? 1; n++ }
    this.tmp.length = 0;
    this.n = n; this.g.instanceCount = n;
    for (const a of [this.aP, this.aS, this.aR, this.aF, this.aC]) { a.needsUpdate = true; a.addUpdateRange ? (a.clearUpdateRanges(), a.addUpdateRange(0, n * a.itemSize)) : 0 }
  }
  once(o) { this.tmp.push(o) }
  clear() { for (const p of this.list) if (p.mesh) dropMiss(p); this.list.length = 0; this.tmp.length = 0; this.g.instanceCount = 0 }
}
// enemy shots: dark rim, bright body, white core, so they read on sand, snow and sea (playbook 4.9)
function shotAtlas() {
  const S = 96, c = document.createElement('canvas'); c.width = S * 4; c.height = S * 2; const x = c.getContext('2d');
  const cols = [['#ff7a1a', '#ffd27a'], ['#ff3ab0', '#ffb0e4'], ['#25c8ff', '#b8f0ff'], ['#9dff2a', '#e4ffb0']];
  const orb = (i, [a, b], r) => { x.save(); x.translate((i % 4) * S + S / 2, M.floor(i / 4) * S + S / 2);
    const g = x.createRadialGradient(0, 0, r * .6, 0, 0, r * 1.45); g.addColorStop(0, a + 'aa'); g.addColorStop(1, a + '00'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, r * 1.45, 0, TAU); x.fill();
    x.fillStyle = '#1a0606'; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill();
    x.fillStyle = a; x.beginPath(); x.arc(0, 0, r * .82, 0, TAU); x.fill(); x.fillStyle = b; x.beginPath(); x.arc(0, 0, r * .55, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, r * .3, 0, TAU); x.fill(); x.restore() };
  const ndl = (i, [a, b]) => { x.save(); x.translate((i % 4) * S + S / 2, M.floor(i / 4) * S + S / 2); x.scale(.42, 1.25); x.fillStyle = '#1a0606'; x.beginPath(); x.arc(0, 0, 30, 0, TAU); x.fill(); x.fillStyle = a; x.beginPath(); x.arc(0, 0, 25, 0, TAU); x.fill(); x.fillStyle = b; x.beginPath(); x.arc(0, 0, 16, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 8, 0, TAU); x.fill(); x.restore() };
  for (let i = 0; i < 4; i++) orb(i, cols[i], 30); ndl(4, cols[0]); ndl(5, cols[1]); orb(6, ['#b04aff', '#e8c0ff'], 32); ndl(7, cols[2]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let FXA, FXT, SOFT, BOOMS, PSH, ESH, EGL, TRCR, EXF;
// effect density, 0.45 to 1: drops when frames run long, so cosmetic particles thin out before the frame rate does
let FXK = IS_TOUCH ? .75 : 1; // 0.9.6: touch devices start at three-quarter effects and earn the rest if frames are quick
// sprite sheets: Kenney Particle Pack (glows, muzzle flashes, sparks, smoke, scorch), Kenney Space Shooter and Topdown Tanks (lasers, bullets, shells, missiles, exhaust), Kenney Explosion Pack and Smoke Particles (explosion and flash flipbooks)
const PX = { soft: 0, bolt: 1, ring: 2, streak: 3, flare: 4, glow: 5, bubble: 6, puff: 7, muzzle: [8, 9, 10, 11, 12], spark: [13, 14, 15, 16, 17, 18], star: [19, 20, 21, 22, 23], smoke: [24, 25, 26, 27, 28, 29, 30, 31, 63], scorch: [32, 33, 34], fire: [35, 36], flame: [37, 38, 39, 40, 41, 42], dirt: [43, 44, 45], light: [5, 46, 47], lens: 48, twirl: [49, 50], magic: [51, 52, 53], ring2: [54, 55], trace: [1, 56, 57, 58, 59, 60] };
const SH = { vulcan: 8, laser: 1, drone: 2, plasma: 3, eOrb: 4, eBolt: 5, eGreen: 6, eX: 7, shell: 9, shellBig: 10, eShell: 11, sand: [12, 13, 14], bomb: 15, eRed: [16, 17, 18], green: 19, blue: 20, mis: [21, 22, 23, 24, 25], exh: [26, 27, 28, 29], gX: 30, bX: 31 };
const BF = { boom: 0, flash: 9, smoke: 18, simple: 27 }; // rows of the boom sheet
function sheet(n) { const t = texL.load('fx/' + n + '.png'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
function initFx() {
  const pt = sheet('particles'), bt = sheet('boom'), bl = sheet('bullets'), it = sheet('items');
  SOFT = new Layer(600, pt, 8, 8, THREE.NormalBlending, 3, false);        // shadows, smoke, scorch
  BOOMS = new Layer(300, bt, 9, 4, THREE.NormalBlending, 60, false, 1.6); SOFT.cos = BOOMS.cos = 1;      // explosion and flash flipbooks
  // 0.9.9: rolling fire and smoke baked in Blender (fluid sim, seen from this game's camera angle) as a 6x6 flipbook: 192 px frames, 112 px on touch
  const xt = texL.load(IS_TOUCH ? 'fx/explflip_s.webp' : 'fx/explflip.webp', t => renderer.initTexture(t)); xt.colorSpace = THREE.SRGBColorSpace; // uploaded on load, not at the first blast
  EXF = new Layer(48, xt, 6, 6, THREE.NormalBlending, 61, false, 1);
  FXA = new Layer(2600, pt, 8, 8, THREE.AdditiveBlending, 65, false, 2.2); FXA.cos = 1;     // muzzle flashes, sparks, glows, tracers
  FXT = new Layer(200, it, 4, 2, THREE.NormalBlending, 88, false);        // pickups
  // projectiles (modern VFX build: white particle textures tinted per weapon, stretched along their flight, a glow halo and a ground shadow)
  PSH = new Layer(700, bl, 4, 1, THREE.AdditiveBlending, 66, false, 1.3, 1);      // player tracers, beams, plasma, missile heads
  EGL = new Layer(900, pt, 8, 8, THREE.AdditiveBlending, 91, false, 1.3);      // enemy shot halos
  ESH = new Layer(900, bl, 4, 1, THREE.NormalBlending, 92, false, 1.35, 1);       // enemy shot cores, always on top
  TRCR = new Layer(400, bl, 4, 1, THREE.AdditiveBlending, 67, false, 1.9, 1);      // 0.9.6 hitscan tracers (muzzle to impact)
}
function updateFx(dt) {
  ESH.update(dt); TRCR.update(dt);
  // every enemy shot gets a coloured halo and a faint shadow on the ground below, for contrast on sand and snow
  const k = 1 / FIELD.k;
  for (const p of ESH.list) { if (p.t < 0 || p.dead) continue; const s = p.s0;
    EGL.once({ x: p.x, y: p.y - .05, z: p.z, s: s * 1.6, sx: M.min(1, p.sx * 1.1), f: PX.soft, rot: p.rot, r: p.hc[0], g: p.hc[1], b: p.hc[2], a: .5 });
    if (sun.castShadow) SOFT.once({ x: gX(p.x + 1.1), y: .25, z: gZ(p.z + 1.3), s: s * 1.1, sx: p.sx, f: PX.soft, rot: p.rot, r: 0, g: 0, b: 0, a: .22 }) }
  // the rounds move first, then their dressing is drawn on top of them, so nothing trails a frame behind
  PSH.update(dt);
  for (const p of PSH.list) { if (!p.hd || p.t < 0 || p.dead) continue; const v = M.hypot(p.vx, p.vz) || 1, ux = p.vx / v, uz = p.vz / v;
    if (!p.fast) { const L = p.s0 * .42; FXA.once({ x: p.x + ux * L, y: p.y + .02, z: p.z + uz * L, s: .85, f: PX.soft, r: 1, g: .82, b: .45, a: .95 }); continue }
    // alien pulse bolt: a spinning glint on the nose, a crackling arc along the body that changes every frame,
    // and a soft sheath in the ship's colour. No orbs.
    const len = p.s0 + (p.s1 - p.s0) * (p.t / p.life), L = len * .42, hv = p.hv ? 1.5 : 1, fl = .75 + .25 * M.sin(G.t * 70 + p.seed);
    FXA.once({ x: p.x + ux * L, y: p.y + .03, z: p.z + uz * L, s: 1.5 * hv * fl, f: PX.flare, rot: G.t * 14 + p.seed, r: M.min(1, p.r + .35), g: M.min(1, p.g + .35), b: M.min(1, p.b + .35), a: .95 });
    FXA.once({ x: p.x - ux * len * .1, y: p.y + .01, z: p.z - uz * len * .1, s: len * 1.15, sx: .2 * hv, rot: p.rot, f: PX.trace[1 + ((G.t * 40 + p.seed) | 0) % 3], r: p.r, g: p.g, b: p.b, a: .7 * fl });
    FXA.once({ x: p.x - ux * len * .5, y: p.y, z: p.z - uz * len * .5, s: len * 1.7, sx: .09 * hv, rot: p.rot, f: PX.soft, r: p.r, g: p.g, b: p.b, a: .32 }) }
  if (G.chainT > 0) { G.chainT -= dt; if (G.chainT <= 0) G.chainN = 0 }
  SOFT.update(dt); BOOMS.update(dt); EXF.update(dt); FXA.update(dt); FXT.update(dt); EGL.update(dt);
}
function clearFx() { SOFT.clear(); BOOMS.clear(); EXF.clear(); FXA.clear(); FXT.clear(); PSH.clear(); ESH.clear(); EGL.clear(); TRCR.clear() }

// ================= effects =================
function flash(x, y, z, s, r = 1, g = .8, b = .5, life = .18) { FXA.add({ x, y, z, s0: s, s1: s * 1.6, life, f0: 0, r, g, b, a0: 1, a1: 0 }) }
function sparks(x, y, z, n, sp = 18, r = 1, g = .75, b = .35, gs = 0) {
  for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(.3, 1) * sp; FXA.add({ x, y, z, vx: M.sin(a) * v, vz: M.cos(a) * v, rot: M.atan2(M.sin(a), -M.cos(a)), life: rnd(.18, .45), s0: rnd(.9, 1.6), s1: .2, sx: .35, f0: PX.streak, r, g, b, a0: 1, a1: 0, drag: 3, gs }) }
  if (n > 3) FXA.add({ x, y, z, life: .16, s0: 1.2 + n * .08, s1: 2.6 + n * .1, f0: pick(PX.spark), rot: rnd(TAU), r, g, b, a0: 1, a1: 0, gs });
}
// a bullet striking metal: a star glint, a crackle of sparks and a quick flash flipbook
function impact(x, y, z, s = 1, r = 1, g = .85, b = .5) {
  FXA.add({ x, y, z, life: .1, s0: 1.6 * s, s1: 2.4 * s, f0: pick(PX.star), rot: rnd(TAU), r, g, b, a0: 1, a1: 0 });
  FXA.add({ x, y, z, life: .12, s0: 1.1 * s, s1: 1.8 * s, f0: pick(PX.spark), rot: rnd(TAU), r, g, b, a0: .9, a1: 0 });
  if (M.random() < .35) BOOMS.add({ x, y, z, life: .2, s0: 1.3 * s, s1: 1.6 * s, f0: BF.flash, fn: 9, fps: 45, rot: rnd(TAU), a0: .9, a1: .5 });
}
function muzzle(x, y, z, ang, s = 1, r = 1, g = .8, b = .45) { FXA.add({ x, y, z, life: .05, s0: 1.7 * s, s1: 2 * s, sx: .7, f0: pick(PX.muzzle), rot: ang, r, g, b, a0: 1, a1: .3 }) }
// cannon fire, the barrel end: a white-hot star, a forward flame tongue, a hot glow and a puff of gun smoke left behind
function muzzleBurst(x, y, z, s = 1) {
  FXA.add({ x, y, z: z - .3 * s, life: .045, s0: 2.4 * s, s1: 2.9 * s, f0: pick(PX.muzzle), rot: rnd(-.3, .3), r: 1, g: .9, b: .65, a0: 1, a1: .4 });
  FXA.add({ x, y, z: z - 1.1 * s, life: .04, s0: 2.6 * s, s1: 3.2 * s, sx: .28, f0: PX.streak, rot: 0, r: 1, g: .75, b: .4, a0: .9, a1: 0 });
  FXA.add({ x, y: y + .1, z, life: .07, s0: 2.2 * s, s1: 3 * s, f0: PX.soft, r: 1, g: .7, b: .35, a0: .55, a1: 0 });
  if (M.random() < .35) SOFT.add({ x: x + rnd(-.15, .15), y, z: z + .2, vz: 9, vx: rnd(-.6, .6), life: .45, s0: .35, s1: 1.3, f0: pick(PX.smoke), rot: rnd(TAU), r: .7, g: .68, b: .64, a0: .3, a1: 0, drag: 1.5 });
}
// a round striking a target: hot flash, sparks thrown back and out, dark fragments, a wisp of smoke;
// heavier hits (or ground hits) kick up more
function hitFx(x, y, z, s = 1, ground = 0) {
  FXA.add({ x, y, z, life: .08, s0: 3 * s, s1: 4 * s, f0: pick(PX.star), rot: rnd(TAU), r: 1, g: .9, b: .65, a0: 1, a1: 0, gs: ground });
  FXA.add({ x, y, z, life: .12, s0: 4.2 * s, s1: 1.6 * s, f0: PX.soft, r: 1, g: .65, b: .3, a0: .8, a1: 0, gs: ground });
  for (let i = 0; i < 4 + s * 3; i++) { const a = PI + rnd(-1.3, 1.3), v = rnd(8, 22) * s; FXA.add({ x, y, z, vx: M.sin(a) * v, vz: -M.cos(a) * v, rot: M.atan2(M.sin(a), M.cos(a)), life: rnd(.14, .34), s0: rnd(1.4, 2.4), s1: .2, sx: .2, f0: PX.streak, r: 1, g: rnd(.6, .85), b: .3, a0: 1, a1: 0, drag: 5, gs: ground }) }
  for (let i = 0; i < 2 + s; i++) { const a = rnd(TAU), v = rnd(3, 9); SOFT.add({ x, y, z, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.3, .6), s0: rnd(.25, .45), s1: .1, f0: pick(PX.dirt), rot: rnd(TAU), vr: rnd(-12, 12), r: .1, g: .09, b: .08, a0: 1, a1: 0, drag: 3, gs: ground }) }
  if (M.random() < .5) SOFT.add({ x, y, z, vz: 3, life: .7, s0: .6 * s, s1: 1.8 * s, f0: pick(PX.smoke), rot: rnd(TAU), r: .35, g: .34, b: .32, a0: .4, a1: 0, gs: ground });
}
function smoke(x, y, z, n, s = 2, gs = 0, dark = .25) {
  for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(.5, 3); const c = dark + rnd(0, .12); SOFT.add({ x: x + rnd(-.6, .6), y, z: z + rnd(-.6, .6), vx: M.sin(a) * v, vz: M.cos(a) * v - 2, life: rnd(1, 2.2), s0: s * rnd(.6, 1), s1: s * rnd(1.8, 2.8), rot: rnd(TAU), vr: rnd(-.6, .6), f0: pick(PX.smoke), r: c, g: c, b: c, a0: .8, a1: 0, drag: 1.2, gs }) }
}
// fireball: a cluster of real fire puffs (boom sheet row 2) that swell, cool from white-yellow to deep orange
// and fade into the smoke, instead of a cartoon starburst
function fireball(x, y, z, s, n, gs, delay = 0) {
  for (let i = 0; i < n; i++) { const a = rnd(TAU), d = rnd(0, .9) * s;
    BOOMS.add({ x: x + M.sin(a) * d, y: y + rnd(0, .4), z: z + M.cos(a) * d, vx: M.sin(a) * rnd(.5, 2) * s, vz: M.cos(a) * rnd(.5, 2) * s, s0: rnd(1.8, 2.8) * s, s1: rnd(3.6, 5) * s, life: rnd(.45, .75), t: -delay - rnd(0, .12), f0: 9 + rint(0, 8), rot: rnd(TAU), vr: rnd(-1, 1), r: 1, g: rnd(.52, .7), b: rnd(.24, .38), a0: 1, a1: 0, drag: 2.5, gs }); // deeper orange, so the blast reads as fire, not a white glow, through bloom
  }
}
function boom(x, y, z, size = 1, gs = 0) {
  // the heart of the blast: the baked fireball rolling into dark smoke (36 frames at 24 fps), fading over its second half
  EXF.add({ x, y: y + .4, z, s0: 6 * size, s1: 7.2 * size, sx: .9, life: 1.5, fps: 24, fn: 36, rot: rnd(-.25, .25), a0: 1, a1: 0, af: .5, gs, must: 1 });
  fireball(x, y, z, size, M.round(1 + size * 1.5), gs); // a few of the old puffs still burst out around it
  FXA.add({ x, y: y + .6, z, s0: 7 * M.min(size, 1.6), s1: 3 * size, life: .14, f0: PX.soft, r: 1, g: .62, b: .3, a0: .75, a1: 0, gs }); // hot core that blooms (kept smaller, so bigger blasts don't white out)
  if (size >= 1) fireball(x + rnd(-1, 1) * size, y, z + rnd(-1, 1) * size, size * .7, 3, gs, rnd(.08, .2));
  if (gs) for (let i = 0; i < 5; i++) SOFT.add({ x: x + rnd(-.6, .6), y: y + .5, z: z + rnd(-.6, .6), vx: rnd(-.4, .4), vz: -1.4 - rnd(1), s0: 1.5 * size, s1: 5 * size, life: rnd(2.4, 3.6), t: -rnd(.2, 1.4), f0: pick(PX.smoke), rot: rnd(TAU), vr: rnd(-.3, .3), r: .16, g: .15, b: .14, a0: .55, a1: 0, gs }); // smoke column drifting off
  if (size > 1.3) fireball(x, y, z, size * 1.2, 4, gs, rnd(.05, .2));
  flash(x, y + .5, z, 5 * M.min(size, 1.5), 1, .62, .3, .2); // capped: a bigger blast means more fire and debris, not a bigger white disc
  sparks(x, y, z, M.round(8 + 8 * size), 16 + 6 * size, 1, .7, .3, gs);
  for (let i = 0; i < 2 + size * 2; i++) BOOMS.add({ x: x + rnd(-1, 1), y: y - .2, z: z + rnd(-1, 1), vz: -1, s0: 1.6 * size, s1: 3.8 * size, life: rnd(1.2, 2), t: -.12, f0: 18 + rint(0, 8), rot: rnd(TAU), vr: rnd(-.5, .5), r: .55, g: .5, b: .46, a0: .8, a1: 0, gs, drag: .5 }); // darker smoke behind the fire
  for (let i = 0; i < 3 + size * 2; i++) { const a = rnd(TAU), v = rnd(4, 11) * size; FXA.add({ x, y: y + .3, z, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.25, .5), s0: rnd(1.2, 2) * size, s1: .3, f0: pick(PX.fire), rot: rnd(TAU), vr: rnd(-4, 4), r: 1, g: .55, b: .2, a0: 1, a1: 0, drag: 4, gs }) }
  for (let i = 0; i < 4 + size * 3; i++) { const a = rnd(TAU), v = rnd(6, 16) * size; SOFT.add({ x, y: y + .4, z, vx: M.sin(a) * v, vz: M.cos(a) * v, life: rnd(.4, .8), s0: rnd(.5, 1) * size, s1: .2, f0: pick(PX.dirt), rot: rnd(TAU), vr: rnd(-8, 8), r: .12, g: .1, b: .09, a0: 1, a1: 0, drag: 3, gs }) }
  if (gs) SOFT.add({ x, y: y + .05, z, life: 9, s0: 4.2 * size, s1: 4.2 * size, f0: pick(PX.scorch), r: .06, g: .05, b: .04, a0: .8, a1: .25, gs: 1, rot: rnd(TAU) }); // scorch
}
function shockwave(x, y, z, s, r = 1, g = .8, b = .5) { FXA.add({ x, y, z, s0: s * .2, s1: s, life: .45, f0: pick(PX.ring2), r, g, b, a0: .9, a1: 0 }) }
// trauma-squared camera shake (playbook 3.3)
let trauma = 0;
function addTrauma(t) { if (S.set.shake && !S.set.rmo) trauma = M.min(.75, trauma + t * .7) }
// camera work: leans toward where the jet is, rolls a touch with its bank, punches in on big moments
// (Mega Bomb, Drive, boss kills) and pulls back a little while a boss is on screen. Off with Reduce Motion.
const CAM = { punch: 0, lean: 0, roll: 0, back: 0, dz: 0, kick: 0 };
// gun recoil on the camera (Major Invasion's gunfeel): each round nudges the view back a little, sustained fire holds it there
function camKick(k) { if (!S.set.rmo) CAM.kick = M.min(.08, CAM.kick + k * .4) }
// (0.9.6: the muzzle point light is not added to the scene: a point light made every lit pixel on the iPad cost more, all mission long)
// one muzzle light that rides the guns with a smoothed envelope (never one light per shot, so fire can't strobe or stack).
// It is in the scene from the start, so the light count never changes mid-fight (no shader rebuilds).
const MZL = new THREE.PointLight(0xffffff, 0, 13, 1.6); MZL.userData = { lvl: 0, hot: 0 };
function muzzleLight(x, y, z, c) { MZL.position.set(x, y + 1.2, z - 1.2); MZL.userData.hot = .07; if (c) MZL.color.setRGB(c[0], c[1], c[2]) }
function stepMuzzleLight(dt) { const u = MZL.userData; u.hot -= dt; u.lvl = u.hot > 0 ? M.min(1, u.lvl + dt * 40) : M.max(0, u.lvl - dt / .08); MZL.intensity = u.lvl * 26 * (.85 + M.random() * .15) }
function camPunch(k) { if (!S.set.rmo) CAM.punch = M.max(CAM.punch, k) }
function applyShake(dt) {
  const s = trauma * trauma, t = performance.now() / 1000, rm = S.set.rmo, live = G.on && P.alive && !rm;
  const k = M.min(1, dt * 3);
  CAM.lean = lerp(CAM.lean, live ? P.x * .085 : 0, k);
  CAM.dz = lerp(CAM.dz, live ? (P.z - FIELD.hz * .4) * .05 : 0, k);
  CAM.roll = lerp(CAM.roll, live ? (P.bank || 0) * .045 : 0, M.min(1, dt * 4));
  CAM.back = lerp(CAM.back, live && G.boss ? .07 : live && P.odT > 0 ? -.045 : 0, M.min(1, dt * 1.5));
  CAM.punch = M.max(0, CAM.punch - dt * 2.2); CAM.kick = M.max(0, CAM.kick - dt * 1.6);
  const pk = CAM.punch * CAM.punch * (3 - 2 * CAM.punch);
  camera.position.x = CAM.lean + .5 * s * (vnoise(t * 22, 1) - .5) * 2;
  camera.position.z = FIELD.cz + CAM.dz + CAM.kick + .5 * s * (vnoise(t * 22, 9) - .5) * 2;
  camera.position.y = FIELD.cy + FIELD.d * (CAM.back - pk * .1);
  camera.rotation.y = .008 * s * (vnoise(t * 20, 5) - .5);
  camera.rotation.z = CAM.roll;
  trauma = M.max(0, trauma - 2.2 * dt); // 0.9.8: Jacob "reduce the shaking": under half the sway, gone faster
}
// a full-screen flash for the biggest moments (kept soft, and off with Reduce Motion)
let FLASHEL = null;
function screenFlash(a = .8, col = '#fff') {
  if (S.set.rmo) a *= .25;
  if (!FLASHEL) { FLASHEL = document.createElement('div'); FLASHEL.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:45;opacity:0;mix-blend-mode:screen'; document.body.appendChild(FLASHEL) }
  FLASHEL.style.transition = 'none'; FLASHEL.style.background = col; FLASHEL.style.opacity = a;
  requestAnimationFrame(() => requestAnimationFrame(() => { FLASHEL.style.transition = 'opacity .45s ease-out'; FLASHEL.style.opacity = 0 }));
}
