// ================= unify shader =================
// Style guide: every model surface carries a real ambientCG photo texture and normal map, projected from three sides
// in the model's own space (so it rides along with the model), and cartoon colours are pulled toward the palette.
const SKIN = {};
const SKINDEF = {
  veh: { top: 'MetalPlates006', side: 'MetalPlates006', sc: .55, amt: .85, ns: .55, sat: .6, rough: .62, metal: .35, tint: [1, 1, .96] },
  bld: { top: 'CorrugatedSteel005', side: 'Concrete034', sc: .32, amt: .9, ns: .7, sat: .45, rough: .82, metal: .1, tint: [1.02, 1, .95] },
  roof: { top: 'RoofingTiles014A', side: 'Concrete034', sc: .5, amt: .95, ns: .8, sat: .5, rough: .85, metal: 0, tint: [1, .98, .95] },
  pad: { top: 'Concrete034', side: 'Concrete034', sc: .3, amt: .9, ns: .6, sat: .35, rough: .9, metal: 0, tint: [.92, .92, .9] },
  ship: { top: 'MetalPlates006', side: 'Rust009', sc: .35, amt: .8, ns: .5, sat: .12, rough: .6, metal: .3, tint: [.9, .95, 1] },
  tree: { top: 'Grass005', side: 'Grass004', sc: .9, amt: 1, ns: 1, sat: .9, rough: .9, metal: 0, tint: [.85, .95, .8] },
  rock: { top: 'Gravel043', side: 'Ground031', sc: .7, amt: 1, ns: 1, sat: .7, rough: .95, metal: 0, tint: [1, 1, 1] },
  // 0.20.0 realistic buildings (Sketchfab CC BY, baked to one 512 px atlas each): they keep their own photo colours, with
  // only a faint concrete grime on top, no desaturation and a higher brightness cap than the cartoon kits needed
  real: { top: 'Concrete034', side: 'Concrete034', sc: .3, amt: .18, ns: .25, sat: 1, rough: .86, metal: .05, tint: [1, 1, 1], cap: .5 },
};
function skinUniforms(kind) {
  if (SKIN['u' + kind]) return SKIN['u' + kind]; const d = SKINDEF[kind];
  const avg = n => { const a = TEX['pa_' + n]; return new THREE.Vector3(a.r, a.g, a.b) };
  return SKIN['u' + kind] = { uTop: { value: TEX['p_' + d.top] }, uSide: { value: TEX['p_' + d.side] }, uTopN: { value: TEX['pn_' + d.top] },
    uTopA: { value: avg(d.top) }, uSideA: { value: avg(d.side) }, uSc: { value: d.sc }, uAmt: { value: d.amt }, uNs: { value: d.ns }, uSat: { value: d.sat }, uTint: { value: new THREE.Vector3(...d.tint) }, uCap: { value: d.cap || .24 } };
}
function skinShader(m, kind) {
  const U = skinUniforms(kind);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vOP; varying vec3 vON;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 tw = vec4(position, 1.), to = vec4(0., 0., 0., 1.); vec3 tnn = normal;
      #ifdef USE_INSTANCING
        tw = instanceMatrix * tw; to = instanceMatrix * to; tnn = mat3(instanceMatrix) * tnn;
      #endif
      vOP = (modelMatrix * tw).xyz - (modelMatrix * to).xyz; vON = normalize(mat3(modelMatrix) * tnn);`);
    sh.fragmentShader = 'uniform sampler2D uTop, uSide, uTopN; uniform vec3 uTopA, uSideA, uTint; uniform float uSc, uAmt, uNs, uSat, uCap; varying vec3 vOP; varying vec3 vON;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 tW = pow(abs(vON), vec3(4.)); tW /= (tW.x + tW.y + tW.z);
      vec3 sP = vOP * uSc;
      vec3 tTop = texture2D(uTop, sP.xz).rgb / uTopA;
      vec3 tSide = (texture2D(uSide, sP.zy).rgb * tW.x + texture2D(uSide, sP.xy).rgb * tW.z) / max(tW.x + tW.z, 1e-3) / uSideA;
      vec3 tD = mix(tSide, tTop, tW.y);
      float bl = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
      diffuseColor.rgb = mix(vec3(bl), diffuseColor.rgb, uSat) * uTint * min(1., uCap / max(bl, .01));   // cap albedo: no glaring white plastic
      diffuseColor.rgb *= mix(vec3(1.), clamp(tD, 0., 2.2), uAmt);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 tn = texture2D(uTopN, sP.xz).xyz * 2. - 1.; normal = normalize(normal + vec3(tn.x, -tn.y, 0.) * uNs * tW.y); }`);
  };
  m.customProgramCacheKey = () => 'skin';
  return m;
}
// re-skin every mesh in a model: one shared material per (kind, original material)
function skinModel(root, kind, shadow = true) {
  root.traverse(o => {
    if (!o.isMesh) return; o.castShadow = shadow; o.receiveShadow = true;
    const swap = old => { const k = kind + old.uuid; if (SKIN[k]) return SKIN[k];
      const m = new THREE.MeshStandardMaterial({ color: old.color ? old.color.clone() : 0xffffff, map: old.map || null, vertexColors: !!old.vertexColors, roughness: SKINDEF[kind].rough, metalness: SKINDEF[kind].metal, envMapIntensity: .7 });
      m.name = old.name; return SKIN[k] = skinShader(m, kind) };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  return root;
}

// ================= scrolling world =================
// Track coordinate t grows as you fly; a point at track t is drawn at screen z = W.s - t (up the screen is -z).
const CW = 150, CL = 40, NX = 150, NZ = 40;
const BIOMES = {
  coast: { sky: 0x9cc8e8, water: [0x0f3442, 0x2a6e74], env: 'sunset', sea: .44, cols: [[.44, 0xb3a27a], [.47, 0x9a8d68], [.5, 0x627340], [.62, 0x55633a], [.74, 0x4a5531], [.86, 0x6e6654], [1, 0x8e887a]], tree: .55, treeTint: null, rock: .08, fog: 0x9cc8e8 },
  desert: { sky: 0xe8c89a, water: [0x123c44, 0x2c7a78], env: 'sky', sea: .2, cols: [[.2, 0x8f7a58], [.36, 0x8a6e4a], [.55, 0x7e5e3c], [.68, 0x6c4a30], [.8, 0x5a3c26], [1, 0x48301f]], tree: .03, treeTint: 0x6a7a3a, rock: .45, fog: 0xe0c094 },
  arctic: { sky: 0xc8dcec, water: [0x0b2235, 0x1c4a66], env: 'sky', sea: .46, cols: [[.46, 0x7a8894], [.5, 0x95a2ad], [.64, 0xa4b0ba], [.8, 0x8b98a4], [.9, 0x707f8c], [1, 0x56636f]], tree: .25, treeTint: 0xd8e6ee, rock: .1, fog: 0xc8dcec },
};
// 0.19.0 The Sky Fleet zones: each borrows a base biome (its props, paint, buildings and enemies) and has its own land, water and sky
const ZONES = {
  ocean: { base: 'coast', sky: 0x86a2b8, fog: 0x8aa4b8, water: [0x071a2c, 0x175064], lift: -.32, tree: .45, rock: .16 }, // Open Ocean: deep water, scattered islands
  city: { base: 'coast', sky: 0x9aa4ae, fog: 0x98a2ac, water: [0x0e1c26, 0x2a4450], lift: .36, tree: .08, rock: .02, town: 3, tex: ['Road007', 'Concrete034', 'MetalPlates006'], // Capital City: asphalt, concrete, steel, town blocks
    cols: [[.44, 0x4a4e52], [.52, 0x565a5e], [.64, 0x5f6266], [.78, 0x53575b], [.9, 0x4a4d51], [1, 0x404347]] },
  ash: { base: 'desert', sky: 0x4a3028, fog: 0x5a382a, water: [0x7a1404, 0xff5a10], sea: .4, tree: .02, rock: .7, lava: 1, tex: ['Ground031', 'Gravel043', 'Rust009'], // the Black Site: basalt and lava
    cols: [[.4, 0x2c2622], [.5, 0x38322c], [.6, 0x2a2521], [.72, 0x403830], [.85, 0x332c26], [1, 0x4a4038]] },
};
const W = { s: 0, spd: 7, biome: 'coast', B: BIOMES.coast, seed: 1, chunks: [], next: 0, onChunk: null, t: 0 };
const _c = new THREE.Color(), _c2 = new THREE.Color();
function H01(x, t) { // 0..1 terrain field (a real-world strip when the mission has one, then back to the noise)
  const R = W.real;
  if (R && t < R.len) { const y = realY(x, t), h = W.B.sea + y / (y < 0 || W.biome === 'desert' ? 12 : 8), k = clamp((R.len - t) / 60, 0, 1); return k >= 1 ? h : lerp(H01n(x, t), h, k) }
  return W.B.lift ? clamp(H01n(x, t) + W.B.lift, 0, 1) : H01n(x, t); // zones lift or sink the whole land (Open Ocean is mostly sea, the Capital mostly land)
}
function H01n(x, t) {
  const B = W.biome, sd = W.seed * 13.7;
  if (B === 'desert') {
    const base = (fbm(x * .018 + sd, t * .018, 4) - .5) * 1.8 + .5;
    const can = M.abs(fbm(x * .01 - sd, t * .012 + 7, 3) - .5); // canyons follow noise ridges
    let h = base * .6 + .25; if (can < .05) h -= (.05 - can) * 7; // carve dry riverbeds
    const mesa = fbm(x * .03 + 40, t * .03 + sd, 3); if (mesa > .62) h += (mesa - .62) * 1.6;
    return clamp(h, 0, 1);
  }
  let h = fbm(x * .02 + sd, t * .02, 5); h = (h - .5) * 2.1 + .5;
  if (B === 'coast') h += .04;
  h += W.bias || 0;
  if (t > W.seaT) h -= M.min(.6, (t - W.seaT) * .006); // open sea for the battleship
  return clamp(h, 0, 1);
}
function hY(h) { const sea = W.B.sea; return h < sea ? -(sea - h) * 12 : (h - sea) * (W.biome === 'desert' ? 12 : 8) } // world height
const W_SEA = () => W.B.sea;
const groundY = (x, t) => M.max(0, hY(H01(x, t)));
const isWater = (x, t) => H01(x, t) < W.B.sea + .005;
const roadX = t => {
  const R = W.real;
  if (R && t >= 0 && t < R.len - 2) { const i = t / 2, a = i | 0, v0 = R.road[a], v1 = R.road[a + 1]; return v0 == null || v1 == null ? 999 : v0 + (v1 - v0) * (i - a) }
  return 26 * M.sin(t * .011 + W.seed) + 10 * M.sin(t * .027 + W.seed * 3);
};
function colAt(h) {
  const cs = W.B.cols; if (h >= cs[0][0] && h < cs[0][0] + .025) return _c.setHex(W.B.water[1]).lerp(_c2.setHex(cs[0][1]), (h - cs[0][0]) / .025); // soft wet edge
  if (h < cs[0][0]) { const d = clamp((cs[0][0] - h) / .12, 0, 1); return _c.setHex(W.B.water[1]).lerp(_c2.setHex(W.B.water[0]), d) }
  for (let i = 1; i < cs.length; i++) if (h <= cs[i][0]) { const a = cs[i - 1], b = cs[i]; const k = (h - a[0]) / (b[0] - a[0]); return _c.setHex(a[1]).lerp(_c2.setHex(b[1]), k * k) }
  return _c.setHex(cs[cs.length - 1][1]);
}
// terrain: ambientCG ground photos (from Jacob's Game Assets) blended per vertex, tinted by the biome palette
const TERR = { tA: { value: null }, tB: { value: null }, tC: { value: null }, nA: { value: null }, nB: { value: null }, nC: { value: null }, aA: { value: new THREE.Vector3(1, 1, 1) }, aB: { value: new THREE.Vector3(1, 1, 1) }, aC: { value: new THREE.Vector3(1, 1, 1) }, uCl: { value: 0 }, uClAmt: { value: .3 } };
const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0, envMapIntensity: .25 });
terrMat.defines.JSS_RAW = ""; /* the ground scrolls past in tiles: wear would show their joins */
terrMat.onBeforeCompile = sh => {
  Object.assign(sh.uniforms, TERR);
  sh.vertexShader = 'attribute vec4 aW; attribute vec2 aT; varying vec4 vW; varying vec2 vT; varying float vY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = aW; vT = aT; vY = position.y;');
  sh.fragmentShader = `uniform sampler2D tA, tB, tC, nA, nB, nC; uniform vec3 aA, aB, aC; uniform float uCl, uClAmt; varying vec4 vW; varying vec2 vT; varying float vY;
  float th(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float tn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x), mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x), f.y); }
  float tfbm(vec2 p){ return tn2(p)*.5 + tn2(p*2.03+7.)*.3 + tn2(p*4.1+3.)*.2; }
  ` + sh.fragmentShader.replace('#include <map_fragment>', `
    // two scales per layer hide tiling; each layer is divided by its own mean so the biome tint (vertex colour) sets the hue
    vec2 u1 = vT / 6.0, u2 = vT / 17.0 + .37;
    vec3 ta = (texture2D(tA, u1).rgb * .55 + texture2D(tA, u2).rgb * .45) / aA;
    vec3 tb = (texture2D(tB, u1).rgb * .55 + texture2D(tB, u2).rgb * .45) / aB;
    vec3 tc = (texture2D(tC, u1).rgb * .55 + texture2D(tC, u2).rgb * .45) / aC;
    vec3 tx = ta * vW.x + tb * vW.y + tc * vW.z;
    float macro = tfbm(vT * .035);
    tx = mix(vec3(1.), tx, 1.35);   // push the photo detail a little past 1:1 so it reads at phone scale
    diffuseColor.rgb *= max(tx, vec3(.2)) * mix(.72, 1.15, macro);
    float cl = smoothstep(.5, .72, tfbm(vT * .011 + vec2(uCl * .02, uCl * .006)));   // drifting cloud shadows
    diffuseColor.rgb *= 1. - cl * uClAmt;
    // surf: a broken white band where land meets sea, washing in and out
    float sw = sin(uCl * 1.3 + tfbm(vT * .25) * 6.) * .5 + .5;
    float band = smoothstep(-.55 - sw * .25, -.18, vY) * (1. - smoothstep(-.05, .12, vY));
    float foam = band * smoothstep(.35, .7, tfbm(vT * 1.3 + vec2(uCl * .15, 0.)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .94, .95), foam * .75);`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { vec3 n1 = texture2D(nA, u1).xyz * vW.x + texture2D(nB, u1).xyz * vW.y + texture2D(nC, u1).xyz * vW.z;
      n1 = n1 * 2. - 1.; normal = normalize(normal + vec3(n1.x, n1.y, 0.) * 1.1); }`);
};
// ================= real-world strips (0.9.11, Jacob: "use real world terrain and build buildings over it") =================
// A mission can fly a strip of a real place, renamed: heights from USGS elevation and roads, water, parks and building
// spots from OpenStreetMap, baked by src/tools/real_strip.py into real/<key>_h.png (16-bit height, tree density),
// real/<key>_c.webp (painted ground, 3 px a unit; _cs at 2 px for phones) and real/<key>.json (building spots, road line).
// The painted ground is drawn with the biome's ground photo on top for close-up detail: two textures instead of six.
const REAL = { cache: {} }, RU = { uSz: { value: new THREE.Vector3(75, 1000, 40) } };
// one material per ground piece: they share one shader, each with its own sharp 40-unit picture of the map
function realMatMake() {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, envMapIntensity: .25 }), U = m.userData.U = { tR: { value: null }, uSeg: { value: 0 } };
  m.defines.JSS_RAW = ""; /* like terrMat: wear shows the joins, and blotches the sea floor under the water */
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, TERR, RU, U);
    sh.vertexShader = 'attribute vec2 aT; varying vec2 vT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = aT;');
    sh.fragmentShader = `uniform sampler2D tR, tA, nA; uniform vec3 aA, uSz; uniform float uCl, uClAmt, uSeg; varying vec2 vT;
  float th(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float tn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x), mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x), f.y); }
  float tfbm(vec2 p){ return tn2(p)*.5 + tn2(p*2.03+7.)*.3 + tn2(p*4.1+3.)*.2; }
  ` + sh.fragmentShader.replace('#include <map_fragment>', `
    vec3 base = texture2D(tR, vec2((vT.x + uSz.x) / (2. * uSz.x), (vT.y - uSeg) / uSz.z)).rgb;
    vec3 ta = texture2D(tA, vT / 5.0).rgb / aA;
    diffuseColor.rgb = base * max(mix(vec3(1.), ta, .45), vec3(.4));
    float cl = smoothstep(.5, .72, tfbm(vT * .011 + vec2(uCl * .02, uCl * .006)));
    diffuseColor.rgb *= 1. - cl * uClAmt;`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { vec3 n1 = texture2D(nA, vT / 5.0).xyz * 2. - 1.; normal = normalize(normal + vec3(n1.x, n1.y, 0.) * .6); }`);
  };
  m.customProgramCacheKey = () => 'realGround2';
  return m;
}
function realY(x, t) {
  const R = W.real, w = 2 * R.hw + 1, fx = clamp(x + R.hw, 0, w - 1.001), ft = clamp(t, 0, R.len - .001), ix = fx | 0, it = ft | 0, ax = fx - ix, at = ft - it, H = R.H, i = it * w + ix;
  return (H[i] * (1 - ax) + H[i + 1] * ax) * (1 - at) + (H[i + w] * (1 - ax) + H[i + w + 1] * ax) * at;
}
// the ground mesh is flat triangles a unit apart: on a real cliff one exact point can sit a unit above the triangle under it,
// so rocks and trees on a real strip sit on the lowest ground round them instead (sunk a touch, never floating)
function realLow(x, t) { return M.min(realY(x, t), realY(x - 1, t), realY(x + 1, t), realY(x, t - 1), realY(x, t + 1)) }
function realI(x, t) { const R = W.real, w = 2 * R.hw + 1; return M.round(clamp(t, 0, R.len)) * w + M.round(clamp(x + R.hw, 0, w - 1)) }
function realV(x, t) { return W.real.V[realI(x, t)] / 255 }
function realHouse(x, t) { return (W.real.K[realI(x, t)] & 64) > 0 }
function realRoad(x, t) { // 0..1, how much of a street is here (any street on the map, not just the highway)
  const R = W.real; if (t < 0 || t > R.len - 1 || M.abs(x) > R.hw - 1) return 0;
  const w = 2 * R.hw + 1, fx = x + R.hw, ix = fx | 0, it = t | 0, ax = fx - ix, at = t - it, K = R.Rd, i = it * w + ix;
  return (K[i] * (1 - ax) + K[i + 1] * ax) * (1 - at) + (K[i + w] * (1 - ax) + K[i + w + 1] * ax) * at;
}
// the nearest street to (x, t) within r units, and which way it runs there: [x, t, dx, dt] or null
function realStreet(x, t, r = 9) {
  let best = null;
  for (let d = 0; d <= r && !best; d++) for (let k = 0, n = M.max(1, d * 6); k < n; k++) {
    const a = k / n * TAU, px = x + M.sin(a) * d, pt = t + M.cos(a) * d;
    if (realRoad(px, pt) > .6) { best = [px, pt]; break }
  }
  if (!best) return null;
  let ba = 0, bv = -1; for (let k = 0; k < 16; k++) { const a = k / 16 * PI, v = realRoad(best[0] + M.sin(a) * 2.2, best[1] + M.cos(a) * 2.2) + realRoad(best[0] - M.sin(a) * 2.2, best[1] - M.cos(a) * 2.2); if (v > bv) { bv = v; ba = a } }
  return [best[0], best[1], M.sin(ba), M.cos(ba)];
}
function realNearB(x, t, r) { const R = W.real; for (const b of R.b) if (M.abs(b[1] - t) < r && (b[0] - x) ** 2 + (b[1] - t) ** 2 < r * r) return true; return false }
async function realLoad(key) {
  if (REAL.cache[key]) return REAL.cache[key];
  const base = 'real/' + key, R = await (await fetch(base + '.json')).json();
  const bm = await createImageBitmap(await (await fetch(base + '_h.png')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const cv = document.createElement('canvas'); cv.width = bm.width; cv.height = bm.height;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bm, 0, 0);
  const w = bm.width, h = bm.height, px = cx.getImageData(0, 0, w, h).data; R.H = new Float32Array(w * h); R.V = new Uint8Array(w * h); R.K = new Uint8Array(w * h); R.Rd = new Float32Array(w * h);
  for (let r = 0; r < h; r++) { const o = (h - 1 - r) * w; for (let c = 0; c < w; c++) { const i = (r * w + c) * 4, b = px[i + 2]; R.H[o + c] = ((px[i] << 8) | px[i + 1]) / 65535 * R.yEnc[0] + R.yEnc[1]; R.V[o + c] = (b & 63) * 4; R.K[o + c] = b & 192; R.Rd[o + c] = b & 128 ? 1 : 0 } }
  // the painted ground in 40-unit pieces: 8 px a unit (5 on phones), sent to the graphics chip only while a piece is on screen
  R.tex = await Promise.all(Array.from({ length: R.segs }, (_, k) => texL.loadAsync(base + '/' + (IS_TOUCH ? 's' : 'c') + String(k).padStart(2, '0') + '.webp').then(t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = IS_TOUCH ? 2 : 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t })));
  R.b.sort((a, b) => a[1] - b[1]); REAL.cache[key] = R; return R;
}
// the road: ambientCG asphalt and gravel shoulders with painted lines, laid as a strip along the route
const ROADMAT = new THREE.MeshStandardMaterial({ roughness: .88, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, envMapIntensity: .25, color: 0xb8b4ac });
const TEXSETS = { coast: ['Grass004', 'Ground037', 'Gravel043'], desert: ['Ground111', 'Ground031', 'Gravel043'], arctic: ['Concrete034', 'Ground031', 'Gravel043'] };
// a big chunk of terrain (reused: rebuilt in place when recycled)
function makeChunk() {
  const g = new THREE.PlaneGeometry(CW, CL, NX, NZ); g.rotateX(-PI / 2);
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const m = new THREE.Mesh(g, terrMat); m.matrixAutoUpdate = true; scene.add(m);
  // trees and rocks: Quaternius Stylized Nature MegaKit models (CC0), one instanced mesh per model per chunk
  const nat = {};
  // trees and rocks share one instanced mesh per model across all six strips (0.9.5): it was one per model per strip,
  // about 90 draw calls with shadows in a busy frame. Each strip owns a block of instances; the whole set scrolls together.
  if (!NATG.root) { NATG.root = new THREE.Group(); scene.add(NATG.root);
    for (const k in NAT) { const N = NAT[k], cap = N.rock ? 10 : 15, im = new THREE.InstancedMesh(N.geo, N.mats, cap * 6); im.frustumCulled = false; im.visible = false; im.castShadow = true; im.receiveShadow = !!N.rock; if (N.depth) im.customDepthMaterial = N.depth; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < cap * 6; i++) im.setMatrixAt(i, ZEROM); NATG.root.add(im); NATG.im[k] = im; NATG.cap[k] = cap; NATG.used[k] = new Array(6).fill(0) } }
  const ci = NATG.n++; for (const k in NAT) nat[k] = { ci };
  const RS = 41, rg = new THREE.BufferGeometry(), rp = new Float32Array(RS * 2 * 3), ru = new Float32Array(RS * 2 * 2), ri = [];
  for (let i = 0; i < RS - 1; i++) { const a = i * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('uv', new THREE.BufferAttribute(ru, 2)); rg.setIndex(ri);
  const road = new THREE.Mesh(rg, ROADMAT); road.renderOrder = 2; road.receiveShadow = true; scene.add(road);
  m.receiveShadow = true;
  return { m, g, nat, road, t0: 0, ci };
}
const _mx = new THREE.Matrix4(), _q = new THREE.Quaternion(), _sv = V3(), _pv = V3(), _up = V3(0, 1, 0);
// Terrain is rebuilt a slice at a time (0.9.5): building a whole 6,000-vertex strip in one frame cost ~15 ms and showed
// as a stutter every few seconds. The strip being built sits far up the track and stays hidden until it's done.
let BASEP = null;
function buildChunk(ch, t0) { const j = buildChunkJob(ch, t0); while (!j.next().done); }
function chunkMat(ch, t0) {
  const R = W.real, k = R && t0 + CL <= R.len + 1 ? M.floor(t0 / R.seg) : -1, tex = k >= 0 ? R.tex[k] : null;
  if (ch.rTex && ch.rTex !== tex) ch.rTex.dispose(); // that piece is behind us: free its memory on the graphics chip
  ch.rTex = tex;
  if (!tex) { ch.m.material = terrMat; return }
  const m = ch.rMat || (ch.rMat = realMatMake()); m.userData.U.tR.value = tex; m.userData.U.uSeg.value = k * R.seg; ch.m.material = m;
  renderer.initTexture(tex); // upload while the piece is still off screen, not on its first frame in view
}
function* buildChunkJob(ch, t0) {
  ch.t0 = t0; chunkMat(ch, t0); const g = ch.g, P = g.attributes.position, C = g.attributes.color, AW = g.attributes.aW, AT = g.attributes.aT, sea = W.B.sea;
  if (!BASEP) { const base = new THREE.PlaneGeometry(CW, CL, NX, NZ); base.rotateX(-PI / 2); BASEP = base.attributes.position.clone(); base.dispose() } const BP = BASEP;
  const slice = M.ceil(P.count / 4);
  for (let i = 0; i < P.count; i++) {
    if (i && i % slice === 0) yield;
    const x = BP.getX(i), lz = BP.getZ(i), t = t0 + CL / 2 - lz; // lz=-CL/2 is the far edge
    let h = H01(x, t);
    const rx = roadX(t), rd = M.abs(x - rx);
    let y = hY(h);
    if (!W.real && W.biome !== 'arctic' && rd < 7.5 && h > W.B.sea + .02) { const k = clamp((rd - 3.9) / 3.6, 0, 1), kk = k * k * (3 - 2 * k); y = lerp(M.max(.15, y * .3) - .08, y, kk); }
    P.setXYZ(i, x, y, lz);
    const c = colAt(h), road = W.biome !== 'arctic' && rd < 2.8 && h > sea + .02;
    // layer weights: A and B swap by a slow noise, C on beaches, mesas, peaks and the sea floor
    const nb = clamp((fbm(x * .07 + 9, t * .07, 3) - .42) * 4, 0, 1);
    let wc = h < sea + .03 ? 1 : W.biome === 'coast' ? clamp((h - .8) * 8, 0, 1) : clamp((h - .74) * 6, 0, 1);
    if (W.biome === 'desert' && h < sea + .06) wc = 1;
    const wa = (1 - wc) * (1 - nb), wb = (1 - wc) * nb;
    AW.setXYZW(i, wa, wb, wc, 0); AT.setXY(i, x, t);
    C.setXYZ(i, c.r, c.g, c.b);
  }
  // road strip: 6 units wide, hidden where the route crosses water or in the arctic
  { const R = ch.road, rp = R.geometry.attributes.position, ru = R.geometry.attributes.uv; let any = false;
    for (let i = 0; i < 41; i++) {
      const lz = CL / 2 - i, t = t0 + i, x = roadX(t), dx = (roadX(t + .5) - roadX(t - .5)), nl = M.hypot(1, dx), on = !(W.real && t < W.real.len) && W.biome !== 'arctic' && !isWater(x, t) && !isWater(x - 2, t) && !isWater(x + 2, t);
      const hw = on ? 3 : 0, nx = 1 / nl, nz = dx / nl, y = M.max(.15, hY(H01(x, t)) * .3) + .06; any = any || on;
      rp.setXYZ(i * 2, x - nx * hw, y, lz - nz * hw); rp.setXYZ(i * 2 + 1, x + nx * hw, y, lz + nz * hw);
      ru.setXY(i * 2, 0, t / 6); ru.setXY(i * 2 + 1, 1, t / 6);
    }
    rp.needsUpdate = ru.needsUpdate = true; R.geometry.computeVertexNormals(); R.geometry.computeBoundingSphere(); R.visible = any; ch.roadOn = any }
  yield; P.needsUpdate = true; C.needsUpdate = true; AW.needsUpdate = true; AT.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  yield;
  // trees and rocks: a few models per region, scattered on land, kept off the road and the shore
  const r = RNG((t0 * 7 + W.seed * 991) | 0), REALC = W.real && t0 < W.real.len, set = REALC && W.biome === 'desert' ? NATSET.coast : NATSET[W.biome], cnt = {};
  for (const k in NATG.im) cnt[k] = 0;
  const zo = -(t0 + CL / 2), ci = ch.ci;
  const put = (k, x, y, lz, s, rx = 0) => { const im = NATG.im[k]; if (!im || cnt[k] >= NATG.cap[k]) return; _q.setFromEuler(_eu.set(rx, r() * TAU, rx * .5)); _mx.compose(_pv.set(x, y, lz + zo), _q, _sv.set(s, s, s)); im.setMatrixAt(ci * NATG.cap[k] + cnt[k]++, _mx) };
  for (let k = 0; k < 220; k++) {
    const x = (r() - .5) * CW, lz = (r() - .5) * CL, t = t0 + CL / 2 - lz, h = H01(x, t);
    if (h < W.B.sea + .05 || h > .86 || M.abs(x - roadX(t)) < 4) continue;
    const dens = REALC ? (realNearB(x, t, 6) ? 0 : realV(x, t) * 1.4) : W.B.tree * (W.biome === 'coast' ? clamp((h - .52) * 5, 0, 1) : 1);
    if (r() > dens) continue;
    // clumps: most trees grow near another one
    const n = r() < .5 ? 1 : 2 + M.floor(r() * 3);
    for (let i = 0; i < n; i++) { const xx = x + (i ? rnd(-3, 3) : 0), zz = lz + (i ? rnd(-3, 3) : 0), tt = t0 + CL / 2 - zz, hh = H01(xx, tt); if (hh < W.B.sea + .05 || M.abs(xx - roadX(tt)) < 4) continue; put(set.t[M.floor(r() * set.t.length)], xx, (REALC ? realLow(xx, tt) : hY(hh)) - .2, zz, NAT_H * (.75 + r() * .5)) }
  }
  for (let k = 0; k < 40; k++) {
    const x = (r() - .5) * CW, lz = (r() - .5) * CL, t = t0 + CL / 2 - lz, h = H01(x, t);
    if (h < W.B.sea + .03 || r() > W.B.rock * 1.6 + .1 || M.abs(x - roadX(t)) < 3.5 || (REALC && (M.abs(realY(x + 2, t) - realY(x - 2, t)) + M.abs(realY(x, t + 2) - realY(x, t - 2)) < 1.4 || realV(x, t) > .1))) continue;
    put(set.r[M.floor(r() * set.r.length)], x, (REALC ? realLow(x, t) - .15 : hY(h)) - .3, lz, (.9 + r() * 1.6), r() * .3);
  }
  for (const k in NATG.im) { const im = NATG.im[k], c = NATG.cap[k], n = cnt[k] || 0; for (let i = n; i < c; i++) im.setMatrixAt(ci * c + i, ZEROM); NATG.used[k][ci] = n; im.visible = NATG.used[k].some(v => v > 0); im.instanceMatrix.needsUpdate = true }
}
// Quaternius Stylized Nature MegaKit (CC0): textured trees with leaf cards and rocks, thinned for mobile
// (src/tools/thin_trees.py). Each model becomes one geometry with a bark group and a leaf group.
const NATG = { root: null, im: {}, cap: {}, used: {}, n: 0 }, ZEROM = new THREE.Matrix4().makeScale(0, 0, 0);
const NAT = {}, NAT_H = 4.6, _eu = new THREE.Euler();
const TREE = {}, ROCK = {}; // older Kenney sets, still used for the hangar and title props
const NATSET = {
  coast: { t: ['commontree-1', 'commontree-2', 'commontree-3', 'commontree-1', 'pine-2'], r: ['rock-medium-1', 'rock-medium-2'] },
  desert: { t: ['deadtree-1', 'deadtree-2'], r: ['rock-medium-1', 'rock-medium-2', 'rock-medium-3'] },
  arctic: { t: ['snowpine-1', 'snowpine-2', 'snowpine-3'], r: ['rock-medium-1', 'rock-medium-3'] }
};
async function loadNature() {
  const names = ['commontree-1', 'commontree-2', 'commontree-3', 'pine-1', 'pine-2', 'pine-3', 'deadtree-1', 'deadtree-2', 'rock-medium-1', 'rock-medium-2', 'rock-medium-3'];
  await Promise.all(names.map(async k => {
    const root = await loadGlb('models/nature/' + k + '.glb'); root.updateMatrixWorld(true);
    const gs = [], mats = []; let leafMap = null;
    root.traverse(o => {
      if (!o.isMesh) return; const gg = o.geometry.clone().applyMatrix4(o.matrixWorld);
      for (const a of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(a)) gg.deleteAttribute(a);
      const src = o.material, leaf = /leaf|leaves/i.test(src.name);
      const m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: leaf ? null : src.normalMap, roughness: .85, metalness: 0, envMapIntensity: .45, alphaTest: leaf ? .5 : 0, side: leaf ? THREE.DoubleSide : THREE.FrontSide });
      if (src.map) src.map.anisotropy = 4; if (leaf) { leafMap = src.map; m.color.setRGB(1.45, 1.5, 1.35) } // the pack's leaf art is dark: lift it to sit with the sunlit grass
      if (leaf) { // foliage normals point out from the crown centre, so leaf cards light like a canopy, not as dark flat cards
        gg.computeBoundingBox(); const c = gg.boundingBox.getCenter(V3()), P_ = gg.attributes.position, N_ = gg.attributes.normal, v = V3();
        for (let i = 0; i < P_.count; i++) { v.fromBufferAttribute(P_, i).sub(c); v.y = v.y * .6 + (gg.boundingBox.max.y - gg.boundingBox.min.y) * .25; v.normalize(); N_.setXYZ(i, v.x, v.y, v.z) } N_.needsUpdate = true }
      gs.push(gg); mats.push(m);
    });
    const geo = mergeGeometries(gs.map(x => x.index ? x.toNonIndexed() : x), true); geo.computeBoundingBox();
    const b = geo.boundingBox, rock = k.startsWith('rock'), h = b.max.y - b.min.y, sc = rock ? 1 / M.max(b.max.x - b.min.x, b.max.z - b.min.z) : 1 / h;
    geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(sc, sc, sc); geo.computeBoundingSphere();
    NAT[k] = { geo, mats, rock, depth: leafMap ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: .5 }) : null };
  }));
  // arctic pines (0.9.8): dark winter needles with snow lying on every upward-facing branch, so the tundra isn't dotted with summer-green trees
  for (const k of ['pine-1', 'pine-2', 'pine-3']) { const N = NAT[k]; if (!N) continue;
    const mats = N.mats.map(m => { const c = m.clone(); if (m.alphaTest > 0) c.color.setRGB(.32, .46, .4); else c.color.setRGB(.5, .45, .4);
      c.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .87, .92), smoothstep(.45, .85, vUp) * .6);') };
      c.customProgramCacheKey = () => 'snowpine' + (m.alphaTest > 0 ? 'L' : 'B'); return c });
    NAT['snow' + k] = { geo: N.geo, mats, rock: false, depth: N.depth } }
}

// trees and rocks: Kenney Nature Kit models, merged with their colours baked into the vertices
const TREE_SETS = { coast: ['tree_oak', 'tree_palm'], desert: ['tree_palmTall', 'tree_fat'], arctic: ['tree_pineRoundA', 'tree_pineDefaultA'] };
function bakeGeo(root, h, leaf, rock) {
  const gs = []; root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); const n = g.attributes.position.count, c = new Float32Array(n * 3), col = (o.material.color || new THREE.Color(1, 1, 1)).clone(); if (rock) col.setRGB(.3, .28, .26); else if (leaf && col.g > col.r * 1.15) col.copy(leaf); for (let i = 0; i < n; i++) { c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); gs.push(g.index ? g.toNonIndexed() : g) });
  const g = mergeGeometries(gs); g.computeBoundingBox(); const b = g.boundingBox, k = h / M.max(b.max.y - b.min.y, .01);
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(k, k, k); g.computeBoundingSphere(); return g;
}
function prepProps() {
  const LEAF = { tree_oak: [.07, .12, .035], tree_fat: [.12, .15, .05], tree_palm: [.1, .16, .045], tree_palmTall: [.13, .16, .05], tree_pineRoundA: [.05, .09, .06], tree_pineDefaultA: [.045, .085, .06] };
  for (const n in LEAF) TREE[n] = bakeGeo(MODELS['n_' + n], n.includes('palm') ? 3.6 : 3.2, new THREE.Color(...LEAF[n]));
  TREE.mat = skinShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMapIntensity: .4 }), 'tree');
  ROCK.geo = bakeGeo(MODELS.n_rock_largeA, .9, null, true);
  ROCK.mat = skinShader(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .3 }), 'rock');
}
// water: one big sheet that stays under the camera, waves scroll with the world
// water: deep colour, two wave layers lit by the low sun, bright glints that bloom
const waterMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uT: { value: 0 }, uS: { value: 0 }, uDeep: { value: new THREE.Color() }, uShal: { value: new THREE.Color() } },
  vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `uniform float uT; uniform float uS; uniform vec3 uDeep; uniform vec3 uShal; varying vec2 vW;
  float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
  float wv(vec2 p){ return n(p*.35 + vec2(uT*.18, uT*.1)) * .6 + n(p*.9 - vec2(uT*.14, -uT*.22)) * .4; }
  void main(){ vec2 p = vec2(vW.x, vW.y - uS); // uS arrives already wrapped (JS), so no wrap line crosses the screen
    // analytic sine-wave normals (no grid artefacts), slow colour variation from value noise
    vec2 g = vec2(0.);
    // eight gentle swells with uneven directions, their strength drifting in broad patches (no visible grid or repeat)
    vec2 q = p + vec2(n(p * .03 + 3.), n(p * .03 - 7.)) * 6.;
    float calm = .55 + .45 * n(p * .025 + uT * .01);
    for (int i = 0; i < 8; i++) { float fi = float(i), a = fi * 2.39996 + .7, k = .55 * pow(1.38, fi), amp = .085 / pow(1.5, fi);
      vec2 d = vec2(cos(a), sin(a)); g += d * k * amp * cos(dot(d, q) * k + uT * (1. + fi * .37)); }
    g *= calm;
    vec3 N = normalize(vec3(-g.x, 1., -g.y));
    float w0 = n(p * .06 + uT * .02) * .7 + n(p * .14 - uT * .02) * .3;
    vec3 L = normalize(vec3(-.42, .62, -.5)), V = vec3(0., 1., 0.), H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.), 140.) * .8 * smoothstep(.35, .75, n(p * .06 + uT * .02));
    float dif = clamp(dot(N, L), 0., 1.);
    vec3 c = mix(uDeep, uShal, w0 * .6) * (.7 + dif * .5) + vec3(1., .9, .75) * spec;
    gl_FragColor = vec4(c, .58 + min(spec, .15));   // lighter: the sea floor's depth colours show through, deep water stays dark
  }`
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(CW, 240).rotateX(-PI / 2), waterMat); water.position.y = .04; water.renderOrder = 1; scene.add(water);
// clouds high above the fight
const CLOUDS = [];
function cloudTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const px = 128 + rnd(-70, 70), py = 128 + rnd(-40, 40), r = rnd(30, 70); const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function initClouds() {
  const tex = cloudTex();
  for (let i = 0; i < 0; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: .12, fog: false }));
    m.renderOrder = 50; m.position.set(rnd(-50, 50), AIR + 14 + rnd(0, 8), rnd(-90, 90)); const s = rnd(26, 48); m.scale.set(s, 1, s * rnd(.5, .8)); m.userData.v = rnd(.4, 1.1); scene.add(m); CLOUDS.push(m);
  }
}
function setBiome(b, seed) {
  const Z = ZONES[b]; if (Z) b = Z.base;
  W.biome = b; W.B = Z ? Object.assign({}, BIOMES[b], Z) : BIOMES[b]; W.zone = Z || null; W.seed = seed || 1;
  if (!ROADMAT.map) { ROADMAT.map = TEX.p_Road007; ROADMAT.normalMap = TEX.pn_Road007; ROADMAT.needsUpdate = true }
  const ts = W.B.tex || TEXSETS[b];
  ['A', 'B', 'C'].forEach((L, i) => { TERR['t' + L].value = TEX['p_' + ts[i]]; TERR['n' + L].value = TEX['pn_' + ts[i]]; const a = TEX['pa_' + ts[i]]; TERR['a' + L].value.set(a.r, a.g, a.b) });
  if (ENVS[W.B.env]) { scene.environment = ENVS[W.B.env]; scene.environmentIntensity = .55 }
  scene.background = new THREE.Color(W.B.sky); scene.fog = new THREE.Fog(W.B.fog, 400, 700);
  waterMat.uniforms.uDeep.value.setHex(W.B.water[0]); waterMat.uniforms.uShal.value.setHex(W.B.water[1]);
  hemi.groundColor.setHex(W.B.lava ? 0x6a2a14 : W.zone && W.zone.town ? 0x5a5e62 : b === 'arctic' ? 0x9fb4c8 : b === 'desert' ? 0x8a6a44 : 0x4a5a3a);
}
function resetWorld(b, seed, s = 0, real = null) {
  setBiome(b, seed); W.s = s; W.t = 0; W.real = real;
  if (real) RU.uSz.value.set(real.hw, real.len, real.seg)
  // 6 chunks: the tilted camera sees far up the screen, so keep plenty built ahead (5 left the top edge popping in)
  if (!W.chunks.length) for (let i = 0; i < 6; i++) W.chunks.push(makeChunk());
  W.next = M.floor((s - 50) / CL) * CL;
  W.job = null; for (const ch of W.chunks) { buildChunk(ch, W.next); chunkVis(ch, true); W.next += CL }
  placeChunks();
}
function placeChunks() { if (NATG.root) NATG.root.position.z = W.s; if (typeof BLD !== 'undefined' && BLD.root) BLD.root.position.z = W.s; for (const ch of W.chunks) { const z = W.s - (ch.t0 + CL / 2); ch.m.position.z = z; ch.road.position.z = z } }
function chunkVis(ch, on) { ch.m.visible = on; ch.road.visible = on && !!ch.roadOn }
function updateWorld(dt) {
  W.s += W.spd * dt; W.t += dt;
  // recycle the chunk that slid off the bottom (at most one rebuild per frame)
  const bottom = W.s - gZ(FIELD.hz) - 22; // just past the bottom edge of the screen, so the spare chunks sit ahead
  if (W.job) { if (W.job.next().done) { W.job = null; chunkVis(W.jobCh, true); if (W.onChunk) W.onChunk(W.jobCh.t0) } } // new strip ready: place its ground targets
  else for (const ch of W.chunks) if (ch.t0 + CL < bottom) { chunkVis(ch, false); W.job = buildChunkJob(ch, W.next); W.jobCh = ch; W.next += CL; W.job.next(); break }
  placeChunks();
  waterMat.uniforms.uT.value = W.t; waterMat.uniforms.uS.value = W.s % 4096; // keeps the numbers small for the iPad's GPU; wraps once every ~10 minutes of flight instead of drawing a seam across the sea at every start TERR.uCl.value = W.t;
  for (const c of CLOUDS) { c.position.z += (W.spd * 1.7 + c.userData.v * 3) * dt; if (c.position.z > FIELD.vh * .5 + 40) { c.position.z = -FIELD.vh * .5 - 40 - rnd(0, 30); c.position.x = rnd(-50, 50) } }
}
