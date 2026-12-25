import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as SkelU from 'three/addons/utils/SkeletonUtils.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createParts } from './lib/jss-look.js';

// ================= pictures on the GPU =================
// 0.9.1: every picture is checked once as it is handed to the GPU. Copies of the same picture (model files each carry their
// own copy of shared sheets) share one GPU texture, and none is bigger than the device can spare: phones and tablets
// 512 px (tablets were 1024 until 0.20.1; effect sheets keep 1024). Only still pictures are touched; canvases that redraw are left alone.
const PIC = { kept: 0, shared: 0, shrunk: 0 };
{
  const D = window.JSS_DEV || {}, cap = D.phone || D.tab ? 512 : 4096, seen = new WeakSet(), bySig = new Map();
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const desc = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate');
  const still = im => im && im.width > 0 && ((typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement));
  const slim = t => {
    const src = t.source, im = src && src.data; if (!src || seen.has(src) || !still(im)) return; seen.add(src);
    let k; try { cv.width = cv.height = 12; cx.clearRect(0, 0, 12, 12); cx.drawImage(im, 0, 0, 12, 12); k = im.width + 'x' + im.height + ':' + Array.from(cx.getImageData(0, 0, 12, 12).data, v => v >> 3).join(',') } catch (e) { return }
    const hit = bySig.get(k); if (hit) { t.source = hit; PIC.shared++; return }
    const lim = /\/fx\//.test(im.src || '') ? Math.max(cap, 1024) : cap, sc = Math.min(1, lim / Math.max(im.width, im.height));
    if (sc < 1) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src.data = c; PIC.shrunk++ }
    seen.add(src); bySig.set(k, src); PIC.kept++;
  };
  if (desc && desc.set) Object.defineProperty(THREE.Texture.prototype, 'needsUpdate', { configurable: true, get: desc.get, set(v) { if (v === true) try { slim(this) } catch (e) {} desc.set.call(this, v) } });
}

// ================= version =================
// The one place the version lives (studio MAJOR.MINOR.PATCH, see CHANGELOG.md): shown on the title and in Credits.
const VERSION = '0.22.0', VERSION_TAG = 'Beta';
for (const [id, pre] of [['tVer', 'v'], ['cVer', '']]) { const e = document.getElementById(id); if (e) e.textContent = pre + VERSION + ' ' + VERSION_TAG }

// ================= utils =================
const M = Math, PI = M.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? M.random() * a : a + M.random() * (b - a);
const rint = (a, b) => M.floor(rnd(a, b + 1));
const pick = a => a[M.floor(M.random() * a.length)];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = id => document.getElementById(id);
const fmt = n => M.round(n).toLocaleString('en-US');
const IS_TOUCH = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const ease = t => 1 - (1 - t) * (1 - t);
// seeded random for repeatable missions
function RNG(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000 } }
// smooth value noise (terrain)
function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
function vnoise(x, y) {
  const xi = M.floor(x), yi = M.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function fbm(x, y, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += vnoise(x * f, y * f) * a; f *= 2.03; a *= .5 } return s / (1 - M.pow(.5, o)) }

// ================= renderer, scene, camera =================
const canvas = $('gl');
// 0.20.1: the scene is drawn into the post stack's own buffer, so a multisampled screen only smoothed the last full-screen
// copy while holding about 4x the screen in graphics memory (~130 MB on an iPad mini). Only Low quality, which draws
// straight to the screen, asks for it (read from the save, as the screen is made before the save is loaded).
let AA0 = false; try { AA0 = ((JSON.parse(localStorage.getItem('stormtalon.v1') || '{}').set) || {}).q === 'low' } catch (e) { }
const renderer = new THREE.WebGLRenderer({ canvas, antialias: AA0, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 1, 600);
camera.rotation.order = 'YXZ';
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
// style guide: low late-afternoon sun from the upper left, warm key, cool sky fill, real shadows
const hemi = new THREE.HemisphereLight(0x8fb2d9, 0x4a4438, .7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b0, 3.2); sun.position.set(-32, 72, -36); scene.add(sun); scene.add(sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; sun.shadow.radius = 3; sun.shadow.intensity = .6; // softer, see-through shadows: sky light fills them in
const ENVS = {};
async function loadEnv(n) { const d = new EXRLoader().parse(await fetchBin('env/' + n + '.exr')); const t = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type); t.colorSpace = THREE.LinearSRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; t.mapping = THREE.EquirectangularReflectionMapping; ENVS[n] = pmrem.fromEquirectangular(t).texture; t.dispose() }
function fitShadow() { // shadow box covers the visible field plus room for things just off screen
  const c = sun.shadow.camera, hw = FIELD.hwAt(-FIELD.hz) / FIELD.k * M.min(2.4, camera.aspect / PLAY_A) + 14, hh = FIELD.vh / 2 / FIELD.k + 14;
  const D = new THREE.Vector3().copy(sun.position).normalize();
  sun.target.position.set(0, 0, 0); sun.position.copy(D.multiplyScalar(120));
  // the light looks down a slant, so widen the box along the slant
  c.left = -hw - 12; c.right = hw + 12; c.top = hh + 12; c.bottom = -hh - 12; c.near = 20; c.far = 260; c.updateProjectionMatrix();
}
// post: bloom on hot things only, then ACES, then the grade and vignette from the style guide
/* 0.22.0: the shared studio look (lib/jss-look.js, the same specs as Steel Badge and Hollis Street): contact shadows, worn paint and grime, sharpening.
   Computers only, not on Low. This game keeps its own glow, tone curve, grade and grain. ?look=0 draws the old picture. */
const LOOK = createParts({ cam: camera, lite: AA0 || !!(window.JSS_DEV && (JSS_DEV.phone || JSS_DEV.tab)) || matchMedia('(pointer: coarse)').matches,
  mood: { scale: 1.5, ao: { radius: 0.9, power: 1.8, strength: 0.9, far: 200 }, wear: { photos: true, rough: 0.4, dirt: 0.5, size: 1.2 }, sharpen: 0.25 } });
let sceneRT; if (LOOK.on) { sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); sceneRT.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }
const composer = new EffectComposer(renderer, sceneRT);
composer.addPass(new RenderPass(scene, camera));
if (LOOK.contact) composer.addPass(LOOK.contact);
/* one broken pixel (a zero-length normal, an endless glint) is blurred by the glow into a black square: clean the picture just before it. isnan first, then a plain cap, because some drivers drop one or the other */
if (LOOK.on) composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.0); gl_FragColor = vec4(min(max(c, vec3(0.0)), vec3(40.0)), 1.0); }' }));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .7, .5, 1.35); composer.addPass(bloom);
composer.addPass(new OutputPass());
const GRADE = { tDiffuse: { value: null }, uCon: { value: 1.12 }, uSat: { value: .94 }, uVig: { value: .3 }, uWarm: { value: new THREE.Color(1.04, 1.0, .93) }, uCool: { value: new THREE.Color(.9, .97, 1.06) }, uT: { value: 0 }, uAsp: { value: 1 }, jssPx: { value: new THREE.Vector2(1, 1) }, tAO: { value: LOOK.contact ? LOOK.contact.out.texture : null } };
const gradePass = new ShaderPass({ uniforms: GRADE,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse, tAO; uniform vec2 jssPx; uniform float uCon, uSat, uVig, uT, uAsp; uniform vec3 uWarm, uCool; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  void main(){ vec4 c0 = texture2D(tDiffuse, vUv);${LOOK.on ? LOOK.sharpen('tDiffuse', 'vUv', 'c0') : ''} vec3 c = c0.rgb;
    ${LOOK.contact ? 'c *= mix(pow(texture2D(tAO, vUv).r, 0.4545), 1.0, smoothstep(0.9, 1.0, max(c.r, max(c.g, c.b))));   /* fire and tracers are never darkened */' : ''}
    float l = dot(c, vec3(.2126,.7152,.0722));
    c = mix(vec3(l), c, uSat);                         // saturation
    c = (c - .5) * uCon + .5;                          // contrast
    c *= mix(uCool, uWarm, smoothstep(.15, .75, l));   // split tone: cool shadows, warm highlights
    vec2 q = (vUv - .5) * vec2(uAsp, 1.); float v = smoothstep(.95, .25, length(q) * .9); c *= mix(1. - uVig, 1., v);
    c += (h(vUv * 911. + uT) - .5) * .018;             // light film grain
    gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }` });
composer.addPass(gradePass);
/* ShaderPass works on its own copy of GRADE, and a copy drops the shadow layer (which made the whole picture black) and never sees later changes: share these three.
   uAsp stays unshared on purpose: its vignette has always been drawn with 1, and that is the look Jacob knows */
for (const k of ['jssPx', 'tAO', 'uT']) gradePass.uniforms[k] = gradePass.material.uniforms[k] = GRADE[k];
let POST = true;
/* 0.21.6 speed pass: the sun's shadow is redrawn every other frame; still shadows stay exact, moving ones lag one frame */
renderer.shadowMap.autoUpdate = false; let shF = 0;
function renderMain() { renderer.shadowMap.needsUpdate = !(shF++ & 1); instFill(); packFill(); if (POST) { GRADE.uT.value = (GRADE.uT.value + .37) % 100; composer.render() } else renderer.render(scene, camera) }
const SUN_OFF = { x: .9, z: .55 }; // where air units' shadows fall on the ground (from sun direction)

// play field: fixed width; height comes from the screen shape
const PW = 32, AIR = 8;
const FIELD = { w: PW, h: 60, hx: PW / 2, hz: 30, d: 80, k: 1, vw: 60, vh: 60, land: false, cy: 88, cz: 0, hwAt: () => PW / 2 };
let PR = M.min(window.devicePixelRatio || 1, 2), PR_CAP = PR;
// Camera: tilted TILT radians forward from straight down (Sky Force-style depth, not a flat map).
// The visible strip of the flying plane (y = AIR) is re-centred on z = 0, so the play field still
// runs from -hz (top of screen) to +hz (bottom). It is wider at the top than the bottom, so
// FIELD.hwAt(z) gives the half width at any row; the player's limits use it, so full range holds.
// Portrait or landscape: the camera height is chosen so the play width fits where the player flies
// (portrait) or at least 50 units of sky show (landscape). Rotating mid-mission glides the camera.
const TILT = .46;
let FIELD_T = null;
let PLAY_A = 1; // aspect of the play column; on a computer's Wide Stage the camera sees wider than the column
function fieldUnit() { // extents for a camera 1 unit above the flying plane
  const a = PLAY_A, t = M.tan(camera.fov * PI / 360), f = M.atan(t);
  const zTop = -M.tan(TILT + f), zBot = -M.tan(TILT - f), cz = -(zTop + zBot) / 2, vh = zBot - zTop;
  const hw = z => (M.cos(TILT) + (cz - z) * M.sin(TILT)) * t * a;
  return { cz, vh, hw };
}
function applyField(h) {
  const U = fieldUnit(), a = PLAY_A;
  FIELD.d = h; FIELD.cy = AIR + h; FIELD.cz = U.cz * h; FIELD.vh = U.vh * h;
  FIELD.h = M.min(FIELD.vh, 96); FIELD.hz = FIELD.h / 2; FIELD.land = a > .9;
  FIELD.hwAt = z => U.hw(z / h) * h;
  FIELD.vw = 2 * FIELD.hwAt(0); FIELD.hx = FIELD.hwAt(FIELD.hz * .55) - .4; // full range: the play field is the whole visible width
  FIELD.k = h / FIELD.cy; // ground point x maps to air-plane x*k (as seen by the camera); z also shifts, see proj()
  camera.position.set(0, FIELD.cy, FIELD.cz); camera.rotation.set(-PI / 2 + TILT, 0, 0);
  camera.far = h * 2.6 + 260; camera.updateProjectionMatrix(); fitShadow();
}
// ground (or any height) to where it appears on the flying plane, and back to the ground
const PJ = { sx: 0, sz: 0 };
function proj(x, y, z) { const t = (FIELD.cy - AIR) / (FIELD.cy - y); PJ.sx = x * t; PJ.sz = FIELD.cz + t * (z - FIELD.cz); return PJ }
const gX = sx => sx / FIELD.k, gZ = sz => FIELD.cz + (sz - FIELD.cz) / FIELD.k;
// Portrait only. Phones and tablets held sideways get a "turn it upright" card and the game pauses;
// a computer screen shows the game as a portrait column in the middle (body becomes the column).
// Wide Stage (0.9.4): on a computer the 3D picture still fills the whole window; the play field, menus and HUD stay
// in the column and the sides are shaded, so there are no black bars and the play area is unchanged.
const COL_A = .62;
function VW() { return document.body.classList.contains('col') ? document.body.clientWidth : window.innerWidth }
const IS_PC = () => !IS_TOUCH || matchMedia('(pointer: fine)').matches; // a computer (mouse or trackpad), touch laptops included
function portraitMode() {
  const land = window.innerWidth > window.innerHeight * .9;
  const sc = /showcase/.test(location.hash);   /* the showcase plays the demo in whatever way the phone is held */
  // 0.9.4: tablets held sideways (iPad) play in the Wide Stage column too; only phones still get the turn-upright card
  const tab = IS_TOUCH && Math.min(screen.width, screen.height) >= 600, turn = land && IS_TOUCH && !sc && !tab;
  // 0.21.0 Full Width: a computer in a landscape window plays across the whole window (Settings > Display > Screen: Column brings back the old column)
  const pc = !sc && IS_PC(); let wide = pc; try { wide = pc && S.set.wide !== 0 } catch (e) { }
  document.body.classList.toggle('col', land && !turn && !wide);
  document.body.classList.toggle('wide', land && wide);
  document.body.classList.toggle('turn', turn);
  if (turn) { try { if (G.on && !G.paused && SCREEN === 'hud') pauseGame(true) } catch (e) { } }
}
try { screen.orientation.lock('portrait').catch(() => { }) } catch (e) { }
// 0.9.9: menus, Operations and the HUD size themselves to the Wide Stage column, not the window. Each width-only @media
// rule (max-width / min-width) is copied once as an @container rule on the column (body.col is the "stage" container),
// so a computer's 384 px column gets the same layout as a 384 px phone. Rules that also test height stay as they are.
(function colQueries() {
  const css = [];
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules } catch (e) { continue }
    for (const r of rules) {
      if (!(r instanceof CSSMediaRule)) continue;
      const c = r.conditionText.replace(/\s+/g, ' ').trim();
      if (/^\((max|min)-width: ?\d+px\)( and \((max|min)-width: ?\d+px\))*$/.test(c)) css.push('@container stage ' + c + '{' + [...r.cssRules].map(x => x.cssText).join('') + '}');
    }
  }
  const st = document.createElement('style'); st.id = 'colq';
  st.textContent = 'body.col{container:stage/inline-size}' + css.join('\n'); document.head.appendChild(st);
})();
let RZ_KEY = '';
function resize(snap) {
  portraitMode();
  const w = VW(), h = window.innerHeight, a = w / h, col = document.body.classList.contains('col');
  const cw = col ? M.min(window.innerWidth, w * 3.2) : w, ca = cw / h; // canvas size (Wide Stage caps very wide windows)
  document.body.style.setProperty('--cvw', cw + 'px');
  // Only reallocate the canvas when the size or resolution really changed. iOS fires resize and
  // visualViewport events in bursts (toolbars, Home Screen layout); rebuilding the buffers each time
  // blanked the canvas for a frame and showed as resolution flicker.
  const key = cw + ':' + w + 'x' + h + '@' + PR;
  if (key === RZ_KEY && snap !== true) return;
  RZ_KEY = key;
  renderer.setPixelRatio(PR); renderer.setSize(cw, h, false);
  composer.setPixelRatio(PR); composer.setSize(cw, h); bloom.resolution.set(cw * PR / 2, h * PR / 2); GRADE.jssPx.value.set(1 / (cw * PR), 1 / (h * PR)); GRADE.uAsp.value = ca;
  camera.aspect = ca; PLAY_A = a;
  const U = fieldUnit(), hz1 = M.min(U.vh, 96) / 2;
  const dW = (PW / 2 + 1) / U.hw(hz1 * .55);   // the width where the player flies fits
  const dH = (a > 1.7 ? 44 : 50) / U.vh;       // at least 50 units tall (44 on wide phones held sideways, so jets stay big)
  FIELD_T = M.max(dW, dH);
  let live = false; try { live = G.on && snap !== true } catch (e) { }
  applyField(live ? FIELD.d : FIELD_T); // aspect changes now; in a mission the height glides in fieldTween
  document.body.classList.toggle('port', a < .9); document.body.classList.toggle('land', a >= .9);
  if (window.onField) window.onField();
}
function fieldTween(dt) {
  if (FIELD_T === null || M.abs(FIELD.d - FIELD_T) < .01) return;
  applyField(FIELD.d + (FIELD_T - FIELD.d) * (1 - M.exp(-dt * 9)));
  if (M.abs(FIELD.d - FIELD_T) < .05) applyField(FIELD_T);
}
// one resize per burst of events, after the layout settles
let rzT = 0; const rzSoon = (ms = 120) => { clearTimeout(rzT); rzT = setTimeout(() => resize(), ms) };
window.addEventListener('resize', () => rzSoon()); window.addEventListener('orientationchange', () => rzSoon(250));
if (window.visualViewport) visualViewport.addEventListener('resize', () => rzSoon());

// ================= loaders =================
const gltfL = new GLTFLoader(), texL = new THREE.TextureLoader();
{ const dr = new DRACOLoader(); dr.setDecoderPath('lib/draco/'); dr.setDecoderConfig({ type: 'wasm' }); gltfL.setDRACOLoader(dr) } // the Void Ace warship hulls ship Draco-compressed (decoder bundled, no CDN)
const MODELS = {}, TEX = {};
// a JSON file the game needs. Safari reports an unreadable reply as "The string did not match the expected pattern" with no file name,
// so: one retry straight from the server (skipping any cached copy), then an error that names the file
async function getJson(p) {
  for (let k = 0; k < 2; k++) {
    try { const r = await fetch(p, k ? { cache: 'reload' } : undefined); if (!r.ok) throw new Error('status ' + r.status); return await r.json() }
    catch (e) { if (k) throw new Error(p.split('/').pop() + ': ' + e.message) }
  }
}
async function loadShip(k) { const j = await getJson('models/' + k + '.json'); const b = atob(j.glb), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Promise((res, rej) => gltfL.parse(u.buffer, '', g => res(g.scene), rej)) }
// animated models (the Quaternius walker robots): clips by file, and a clone that keeps each copy's own skeleton.
// A plain clone(true) of a skinned mesh still points at the original's bones, so it drew in one fixed spot (the "broken mech").
const ANIMS = {};
function hasSkin(o) { let k = false; o.traverse(c => { if (c.isSkinnedMesh) k = true }); return k }
function cloneDeep(o) { return hasSkin(o) ? SkelU.clone(o) : o.clone(true) }
// Claude artifact pages can't serve .glb or .exr files, so there the game reads base64 .json copies of the same files
// (src/tools/pack_b64.py); GitHub Pages and local testing read the real files
const B64 = /[?&]b64/.test(location.search) || !/github\.io$|^localhost$|^127\./.test(location.hostname);
async function fetchBin(p) {
  if (!B64) { const r = await fetch(p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.arrayBuffer() }
  const j = await getJson(p + '.json'), b = atob(j.b64), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer;
}
async function loadGlb(path) { const buf = await fetchBin(path); return new Promise((res, rej) => gltfL.parse(buf, path.replace(/[^/]*$/, ''), g => res(g.scene), rej)) }
async function loadGround(n) { const t = await texL.loadAsync('tex/ground/' + n + (n === 'road' ? '.png' : '.webp')); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; TEX['g_' + n] = t; return t }
// 0.20.0: the realistic buildings each carry their own 512 px atlas. On touch screens they are seen small from the jet,
// so their atlases are cut to 256 px (structures everywhere, town blocks on phones; phone structures 192 px) to keep graphics memory under 0.19.
const RL_PX = IS_TOUCH ? 256 : 0, RL_PHONE = IS_TOUCH && M.min(screen.width, screen.height) < 600;
function rlShrink(g, n) {
  if (!RL_PX || (n[0] !== 's' && !RL_PHONE)) return g;
  const px = RL_PHONE && n[0] === 's' ? 192 : RL_PX; // phones: the small yard pieces drop to 192 px
  g.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) { const t = m[k], im = t && t.image; if (!im || im._rl || (im.width || 0) <= px) continue; const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(im, 0, 0, px, px); c._rl = 1; if (im.close) im.close(); t.image = c; t.needsUpdate = true } });
  return g;
}
async function loadJsonGlb(path) { const j = await getJson(path); const b = atob(j.glb), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Promise((res, rej) => gltfL.parse(u.buffer, '', g => { if (g.animations && g.animations.length) ANIMS[path] = g.animations; res(g.scene) }, rej)) }
async function loadPbr(n) { // ambientCG colour + normal pair from tex/pbr; avg = mean colour, so detail can be applied around 1.0
  const [c, nm] = await Promise.all([texL.loadAsync('tex/pbr/' + n + '_c.webp'), texL.loadAsync('tex/pbr/' + n + '_n.webp')]);
  c.colorSpace = THREE.SRGBColorSpace; for (const t of [c, nm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8 }
  const cv = document.createElement('canvas'); cv.width = cv.height = 8; const x = cv.getContext('2d'); x.drawImage(c.image, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data;
  let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2] } const k = 64 * 255, lin = v => M.pow(v / k, 2.2);
  TEX['p_' + n] = c; TEX['pn_' + n] = nm; TEX['pa_' + n] = new THREE.Color(lin(r), lin(g), lin(b)); return c;
}
async function loadTex(n) { const t = await texL.loadAsync('tex/' + n + '.webp'); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; TEX[n] = t; return t }

// ================= save =================
const SAVE_KEY = 'stormtalon.v1';
const DEF_SAVE = () => ({
  name: '', cr: 1200, xp: 0, lv: 1, pts: 0, perks: {}, jet: 'talon',
  jets: { talon: { a: 0, s: 0, e: 0, r: 0 } },
  arms: { vulcan: 1 }, eq: { p: 'vulcan', s: null, u: null }, bombs: 3,
  prog: { 0: 0 }, stars: {}, best: {}, gauntlet: 0, tut: 0, look: {}, lookOwn: {},
  set: { mus: .6, sfx: .85, shake: 1, rmo: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0, hap: 1, diff: 1, sens: 1, q: 'auto' }
});
let S;
function loadSave() {
  try { S = Object.assign(DEF_SAVE(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); S.set = Object.assign(DEF_SAVE().set, S.set || {}) } catch (e) { S = DEF_SAVE() }
}
function save() { if (/showcase/.test(location.hash)) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)) } catch (e) { } }
loadSave();

// ================= audio =================
const AC = new (window.AudioContext || window.webkitAudioContext)();
const sfxBus = AC.createGain(); sfxBus.connect(AC.destination);
const SFX = {};
let audioOn = false;
function unlockAudio() {
  voxLoadST();
  if (audioOn && AC.state === 'running') return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) { }
  AC.resume(); const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(0);
  audioOn = true; if (MUS.want) MUS.play(MUS.want, true);
}
window.addEventListener('touchend', unlockAudio, { passive: true }); window.addEventListener('click', unlockAudio); window.addEventListener('keydown', unlockAudio);
async function loadSfx(n) { try { const ab = await (await fetch('sfx/' + n + '.mp3')).arrayBuffer(); SFX[n] = await AC.decodeAudioData(ab) } catch (e) { } }
const sfxLast = {};
// radio voices, rendered with the studio character-design skill: the Hive (Kokoro af_nicole, alien treatment),
// Gen. Halloran (gen) and Overwatch (sgt) on Earth's radio, the Hive (hive). Lines are the on-screen comms text, one clip each.
const VOXST = /*VOXST*/{}; const VBUF = {}; let vSrc = null;
let voxReq = 0; function voxLoadST() { if (voxReq) return; voxReq = 1; for (const k of ['hive', 'gen', 'sgt']) fetch('voice/' + k + '.mp3').then(r => r.arrayBuffer()).then(ab => AC.decodeAudioData(ab)).then(b => VBUF[k] = b).catch(() => { }) }
function voxSay(spk, line) {
  if (!(VOXST[spk] && VOXST[spk].i[line])) for (const k in VOXST) if (VOXST[k].i[line]) { spk = k; break } /* a line voices as whoever recorded it */
  const I = VOXST[spk], b = VBUF[spk]; if (!I || !b || S.set.voice === 0 || !audioOn) return 0;
  const v = I.i[line]; if (!v) return 0; const [off, dur] = v[0];
  try { if (vSrc) vSrc.stop() } catch (e) { }
  const s = AC.createBufferSource(); s.buffer = b; const g = AC.createGain(); g.gain.value = M.max(.35, S.set.sfx) * 1.1; s.connect(g); g.connect(sfxBus); s.start(0, off, dur); vSrc = s;
  if (MUS.duck) { MUS.duck(true); setTimeout(() => MUS.duck(false), dur * 1000 + 300) } return dur;
}
function sfx(n, vol = 1, rate = 1, gap = 0.035) {
  const b = SFX[n]; if (!b || !audioOn || S.set.sfx <= 0) return;
  const t = AC.currentTime; if (sfxLast[n] && t - sfxLast[n] < gap) return; sfxLast[n] = t;
  const s = AC.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (1 + rnd(-.04, .04));
  const g = AC.createGain(); g.gain.value = vol * S.set.sfx; s.connect(g); g.connect(sfxBus); s.start();
}
// music: one <audio> at a time with a crossfade
const MUS = {
  el: null, cur: '', want: '', fadeT: null,
  play(n, force) {
    this.want = n; if (!audioOn && !force) return; if (this.cur === n && this.el && !this.el.paused) return;
    const old = this.el, el = new Audio('music/' + n + '.mp3'); el.loop = true; el.volume = 0; el.preload = 'auto';
    el.play().catch(() => { }); this.el = el; this.cur = n;
    const tgt = () => .55 * S.set.mus; let k = 0; clearInterval(this.fadeT);
    this.fadeT = setInterval(() => { k = M.min(1, k + .06); el.volume = tgt() * k; if (old) { old.volume = M.max(0, old.volume - .05); } if (k >= 1) { clearInterval(this.fadeT); if (old) { old.pause(); old.src = '' } } }, 50);
  },
  vol() { if (this.el) this.el.volume = .55 * S.set.mus },
  duck(on) { if (this.el) this.el.volume = .55 * S.set.mus * (on ? .35 : 1) }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (MUS.el) MUS.el.pause(); AC.suspend() } else { if (MUS.el && audioOn) MUS.el.play().catch(() => { }); if (audioOn) AC.resume() } });

// haptics (App Store build bridges this; browsers that support vibrate get a tick)
let hapT = 0;
// App Store build (app/, Capacitor): the iPhone/iPad app runs at capacitor://localhost. APP_NATIVE switches on real
// phone haptics and keeps the studio-site pieces (Showcase chip and links) out of the app.
window.APP_NATIVE = (() => { try { return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) } catch (e) { return false } })();
if (window.APP_NATIVE) document.documentElement.classList.add('native');
function buzz(n = 1) {
  if (!S.set.hap) return; const t = performance.now(); if (t - hapT < (n > 1 ? 90 : 45)) return; hapT = t;
  try { if (window.APP_NATIVE) { const H = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.Haptics; if (H) { H.impact({ style: n > 2 ? 'HEAVY' : n > 1 ? 'MEDIUM' : 'LIGHT' }); return } } if (IN.gp && !IS_TOUCH && navigator.getGamepads) { const g = bestPad(navigator.getGamepads()), v = g && performance.now() - g.timestamp < 20000 && g.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: n > 2 ? 280 : n > 1 ? 140 : 70, strongMagnitude: n > 2 ? .9 : n > 1 ? .5 : .2, weakMagnitude: .4 }).catch(() => {}); return } if (navigator.vibrate && IS_TOUCH) navigator.vibrate(n > 2 ? [30, 40, 30] : n > 1 ? 22 : 9) } catch (e) { }
}

// ================= input =================
// touch: the jet follows your finger's movement (relative), so your finger never covers it
const IN = { dx: 0, dz: 0, kx: 0, kz: 0, drag: false, roll: false, bomb: false, od: false, pause: false, gp: false };
const KEY = {};
let dragId = null, lastX = 0, lastY = 0, lastTap = 0;
function pxToWorld() { return FIELD.vh / window.innerHeight } // world units per screen pixel at the air plane
canvas.addEventListener('pointerdown', e => {
  // the newest finger always takes over: a lifted finger the browser never reported can't lock the stick
  if (dragId !== null && dragId !== e.pointerId) { try { canvas.releasePointerCapture(dragId) } catch (_) { } }
  dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY; IN.drag = true; touchRing(e, true);
  const now = performance.now(); if (e.pointerType !== 'mouse' && now - lastTap < 280) IN.roll = true; lastTap = now;
  try { canvas.setPointerCapture(e.pointerId) } catch (_) { }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== dragId) return;
  if (e.pointerType === 'mouse' && e.buttons === 0) { endDrag(e); return }
  const k = pxToWorld() * (S.set.sens || 1) * 1.15;
  IN.dx += (e.clientX - lastX) * k; IN.dz += (e.clientY - lastY) * k; lastX = e.clientX; lastY = e.clientY; touchRing(e, true);
});
const endDrag = e => { if (e.pointerId === dragId) { dragId = null; IN.drag = false; touchRing(e, false) } };
// a soft ring where the finger is, so the player knows the drag registered (the jet moves relative to it, never under it)
function touchRing(e, on) { const t = $('touch'); if (!t || e.pointerType === 'mouse') return; if (on) { t.style.left = e.clientX + 'px'; t.style.top = e.clientY + 'px' } t.classList.toggle('on', on) }
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag); canvas.addEventListener('lostpointercapture', endDrag);
// anything that takes the screen away (a call, the app switcher, a system gesture) lets go of the stick and every held key
function dropInput() { dragId = null; IN.drag = false; IN.dx = IN.dz = 0; for (const k in KEY) KEY[k] = false; const t = $('touch'); if (t) t.classList.remove('on') }
window.addEventListener('blur', dropInput); document.addEventListener('visibilitychange', () => { if (document.hidden) dropInput() });
window.addEventListener('keydown', e => {
  KEY[e.code] = true;
  if (e.code === 'Space' || e.code === 'ShiftLeft') IN.roll = true;
  if (e.code === 'KeyB' || e.code === 'KeyX') IN.bomb = true;
  if (e.code === 'KeyF' || e.code === 'KeyE') IN.od = true;
  if (e.code === 'Escape' || e.code === 'KeyP') IN.pause = true;
});
window.addEventListener('keyup', e => { KEY[e.code] = false });
const gpPrev = {};
function pollInput() {
  IN.kx = (KEY.ArrowRight || KEY.KeyD ? 1 : 0) - (KEY.ArrowLeft || KEY.KeyA ? 1 : 0);
  IN.kz = (KEY.ArrowDown || KEY.KeyS ? 1 : 0) - (KEY.ArrowUp || KEY.KeyW ? 1 : 0);
  // the Showcase gallery's attract demo (#showcase) is bot-flown: it never reads the pad the gallery itself is using
  const pads = navigator.getGamepads && !/showcase/.test(location.hash) ? navigator.getGamepads() : [];
  for (const p of [bestPad(pads)]) {
    if (!p) continue; IN.gp = true;
    const ax = p.axes[0] || 0, az = p.axes[1] || 0;
    const sl = M.hypot(ax, az); if (sl > .16) { const n = M.min(1, (sl - .16) / .8), k = (n * .6 + n * n * .4) / sl; IN.kx = ax * k; IN.kz = az * k } /* round dead zone, no jump at its edge */
    if (p.buttons[14] && p.buttons[14].pressed) IN.kx = -1; if (p.buttons[15] && p.buttons[15].pressed) IN.kx = 1;
    if (p.buttons[12] && p.buttons[12].pressed) IN.kz = -1; if (p.buttons[13] && p.buttons[13].pressed) IN.kz = 1;
    const b = i => p.buttons[i] && p.buttons[i].pressed, edge = i => { const v = b(i), was = gpPrev[i]; gpPrev[i] = v; return v && !was };
    // fire: X, RT or LT (triggers analog past a light squeeze); Obliterate moved to Y alone so RT can fire (1.17.x controller pass)
    const trig = i => b(i) || (p.buttons[i] && p.buttons[i].value > .3);
    IN.gpFire = b(2) || trig(7) || trig(6);
    // buttons only count while a mission is actually running: the pad's A/B also drive the pause and boon menus,
    // and a press that picks Resume must not leave a roll or a Nova Storm queued for the moment play restarts
    const live = G.on && !G.paused && !G.hold;
    const ro = edge(0) | edge(5), bo = edge(1) | edge(4), od = edge(3), pa = edge(9);
    if (live) { if (ro) IN.roll = true; if (bo) IN.bomb = true; if (od) IN.od = true }
    if (pa) IN.pause = true;
    break;
  }
}
// called when play (re)starts from a menu: buttons already held (the A that picked Resume or Next) are not new presses
/* the pad in use, not the first one listed */
function bestPad(pads) { let g = null; for (const p of pads) if (p && p.connected && (!g || (p.mapping === 'standard') > (g.mapping === 'standard') || p.mapping === g.mapping && p.timestamp > g.timestamp)) g = p; return g }
function gpSync() { const pads = navigator.getGamepads && !/showcase/.test(location.hash) ? navigator.getGamepads() : []; for (const p of [bestPad(pads)]) { if (!p) continue; p.buttons.forEach((x, i) => gpPrev[i] = !!(x && x.pressed)); break } }

// ================= small UI helpers =================
let toastT = null;
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 1800) }
