// ================= game data =================
// Jets: each has 4 upgrade tracks (Armour, Shield, Engine, Reactor), 5 levels each
const JETS = {
  talon: { name: 'Talon', cls: 'Scout', spr: 'silverwing', model: 'Striker', tex: 'striker_blue', len: 4.6, hp: 100, sh: 60, spd: 1, bombs: 3, price: 0, lv: 1, perk: 'Balanced. Easy to fly.', tier: 1 },
  hornet: { name: 'Hornet', cls: 'Interceptor', spr: 'vtolglider', model: 'Bob', tex: 'bob_orange', len: 4.2, hp: 80, sh: 70, spd: 1.22, bombs: 3, price: 9000, lv: 4, perk: 'Fast. Roll recharges 30% sooner.', tier: 2, rollK: .7 },
  rhino: { name: 'Rhino', cls: 'Destroyer', spr: 'deathrow', model: 'Spitfire', tex: 'spitfire_red', len: 5, hp: 165, sh: 90, spd: .88, bombs: 5, price: 16000, lv: 7, perk: 'Tough. +25% missile and rocket damage.', tier: 2, secK: 1.25 },
  wraith: { name: 'Wraith', cls: 'Phantom', spr: 'sonicwing', model: 'Zenith', tex: 'zenith_red', len: 4.8, hp: 130, sh: 120, spd: 1.14, bombs: 4, price: 32000, lv: 11, perk: '+15% gun damage. Obliterate charges 25% faster.', tier: 3, priK: 1.15, odK: 1.25 },
  mantis: { name: 'Mantis', cls: 'Tiltrotor', spr: 'helo', model: 'Bob', tex: 'bob_orange', len: 5, hp: 140, sh: 90, spd: .95, bombs: 4, price: 12000, lv: 5, perk: 'Steady. +20% secondary damage.', tier: 2, secK: 1.2 },
  viper: { name: 'Viper', cls: 'Racer', spr: 'maxdelta', model: 'Zenith', tex: 'zenith_red', len: 4.6, hp: 85, sh: 75, spd: 1.32, bombs: 3, price: 20000, lv: 8, perk: 'Fastest. Roll recharges 40% sooner.', tier: 3, rollK: .6 },
  corsair: { name: 'Corsair', cls: 'Gunboat', spr: 'northstar', model: 'Insurgent', tex: 'insurgent_red', len: 5.2, hp: 150, sh: 110, spd: 1.04, bombs: 4, price: 26000, lv: 10, perk: '+10% gun damage.', tier: 3, priK: 1.1 },
  juggernaut: { name: 'Juggernaut', cls: 'Dreadnought', spr: 'gunship', model: 'Omen', tex: 'omen_orange', len: 6, hp: 240, sh: 160, spd: .82, bombs: 6, price: 45000, lv: 14, perk: 'Heaviest. +40% secondary damage.', tier: 3, secK: 1.4, priK: 1.05 },
};
// 0.17.1 each ship's own Nova Storm: the crest (main) and skirt (edge) colours, and its name in the hangar
const NOVA_LOOK = {
  talon: { n: 'Ion Storm', c: [.35, .9, 1], v: [.75, .4, 1] }, hornet: { n: 'Hive Fire', c: [1, .72, .2], v: [1, .3, .12] },
  mantis: { n: 'Verdant Surge', c: [.45, 1, .55], v: [.1, .75, .7] }, rhino: { n: 'Forge Wave', c: [1, .55, .15], v: [1, .9, .3] },
  viper: { n: 'Neon Rush', c: [1, .35, .85], v: [.55, .3, 1] }, wraith: { n: 'Ghost Tide', c: [.85, .95, 1], v: [.45, .6, 1] },
  corsair: { n: 'Gilded Storm', c: [1, .82, .35], v: [.9, .2, .3] }, juggernaut: { n: 'Red Dawn', c: [1, .25, .2], v: [1, .6, .2] },
};
const JET_ORDER = ['talon', 'hornet', 'mantis', 'rhino', 'viper', 'wraith', 'corsair', 'juggernaut'];
const TRACKS = [
  { k: 'a', name: 'Armour', ic: '🛡', d: '+15% hull per level' },
  { k: 's', name: 'Shield', ic: '🔷', d: '+18% shield, faster recharge' },
  { k: 'e', name: 'Engine', ic: '🔥', d: '+6% speed per level' },
  { k: 'r', name: 'Reactor', ic: '⚙', d: '+6% fire rate per level' },
];
const trackCost = (jet, lvl) => M.round((300 + lvl * lvl * 330) * (1 + (JETS[jet].tier - 1) * .4) / 50) * 50;

// Weapons: primary (guns), secondary (missiles and bombs), support
const ARMS = {
  vulcan: { slot: 'p', name: 'Pulse Cannon', ic: '⁞', d: 'Rapid energy bolts. Another barrel each level. Level 3+: locks two targets at once.', price: 0, lv: 1 },
  laser: { slot: 'p', name: 'Pulse Laser', ic: '┃', d: 'Heavy bolts that punch through targets. Level 3+: locks two targets at once.', price: 4500, lv: 3 },
  scatter: { slot: 'p', name: 'Scatter Gun', ic: '⋔', d: 'A wide spread. Best against swarms.', price: 6500, lv: 5 },
  plasma: { slot: 'p', name: 'Plasma Lance', ic: '◉', d: 'Plasma orbs that burst on impact. Level 3+: locks two targets at once.', price: 14000, lv: 9 },
  homing: { slot: 's', name: 'Seeker Swarm', ic: '➶', d: 'Plasma seekers that hunt down the nearest targets.', price: 3000, lv: 2 },
  rockets: { slot: 's', name: 'Arc Caster', ic: 'ϟ', d: 'Lightning that leaps from enemy to enemy, air and ground.', price: 5000, lv: 4 },
  bombs: { slot: 's', name: 'Ion Lance', ic: '‖', d: 'A searing beam fired straight ahead that cuts through everything in its path.', price: 6000, lv: 6 },
  drones: { slot: 'u', name: 'Wing Drones', ic: '◈', d: 'Two drones fly and fire beside you.', price: 7000, lv: 5 },
  barrier: { slot: 'u', name: 'Phase Barrier', ic: '◎', d: 'A bubble that soaks up a hit, then recharges.', price: 9000, lv: 7 },
  magnet: { slot: 'u', name: 'Salvage Magnet', ic: '⊕', d: 'Pulls in pickups from far away. +10% credits.', price: 4000, lv: 3 },
  nanites: { slot: 'u', name: 'Repair Nanites', ic: '✚', d: 'Repairs your hull even under fire.', price: 8000, lv: 8 },
};
const ARM_ORDER = { p: ['vulcan', 'laser', 'scatter', 'plasma'], s: ['homing', 'rockets', 'bombs'], u: ['drones', 'barrier', 'magnet', 'nanites'] };
const SLOT_NAME = { p: 'Primary Gun', s: 'Secondary', u: 'Support' };
const armUpCost = (k, lvl) => M.round((ARMS[k].price * .12 + 700) * lvl * (lvl + 1) / 2 / 50) * 50;
const BOMB_COST = 600;

// Pilot perks: three branches; tiers need points spent in that branch
const PERKS = {
  gun: { name: 'Gunner', col: '#ffb347', list: [
    { k: 'dmg', name: 'Hot Barrels', d: '+6% gun damage per rank', max: 3, req: 0 },
    { k: 'rof', name: 'Rapid Feed', d: '+6% fire rate per rank', max: 3, req: 0 },
    { k: 'war', name: 'Warheads', d: '+15% secondary damage per rank', max: 2, req: 2 },
    { k: 'crit', name: 'Overkill', d: '12% of hits deal double damage', max: 1, req: 4 },
  ] },
  ace: { name: 'Ace', col: '#62d6ff', list: [
    { k: 'eva', name: 'Evasive', d: 'Roll recharges 12% faster per rank', max: 3, req: 0 },
    { k: 'aft', name: 'Afterburner', d: '+5% flight speed per rank', max: 2, req: 0 },
    { k: 'graze', name: 'Graze', d: 'Near misses charge Obliterate', max: 2, req: 2 },
    { k: 'ghost', name: 'Ghost', d: 'Rolling clears nearby shots', max: 1, req: 4 },
  ] },
  eng: { name: 'Engineer', col: '#74f29b', list: [
    { k: 'hull', name: 'Bulwark', d: '+8% hull per rank', max: 3, req: 0 },
    { k: 'rech', name: 'Recharge', d: 'Shield recharges 20% faster per rank', max: 3, req: 0 },
    { k: 'salv', name: 'Salvager', d: '+8% credits per rank', max: 3, req: 2 },
    { k: 'pay', name: 'Extra Payload', d: 'Carry one more Nova Storm', max: 1, req: 4 },
  ] },
};
const perk = k => S.perks[k] || 0;
const branchPts = b => PERKS[b].list.reduce((a, p) => a + perk(p.k), 0);
const xpNeed = lv => M.round(400 + lv * 260 + lv * lv * 45);
const MAX_LV = 30;

// Sectors and missions
const SECTORS = [
  { name: 'Coastline', biome: 'coast', d: 'Islands, beaches and their navy.', boss: 'Leviathan Battleship' },
  { name: 'Badlands', biome: 'desert', d: 'Canyons, oil fields and armour.', boss: 'The Black Talon' },
  { name: 'Frostline', biome: 'arctic', d: 'Frozen sea and their last fortress.', boss: 'The Iron Crown' },
  // 0.19.0 The Sky Fleet (Jacob: "new stages for the 3 bosses, a new set of zones and terrains to match them"; then "the same as the other zones.
  // 5 levels of combat and a 6th boss"): three more sectors, each on its own land (c_world ZONES; every mission names its zone) and each ending in one
  // of Earth's secret airborne warships, the Void Ace hulls repainted. biome here is the zone's base biome.
  { name: 'Open Ocean', biome: 'coast', d: 'Deep water and their flying carrier.', boss: 'EDS Valiant' },
  { name: 'Capital City', biome: 'coast', d: 'Their capital and its flagship.', boss: 'Requiem' },
  { name: 'The Black Site', biome: 'desert', d: 'Burning hills and their last weapon.', boss: 'Project Ash' },
];
const MISSIONS = [
  [
    { n: 'First Light', d: 'Break the patrols over the beaches.', real: 'firstlight', len: 110, diff: 1, obj: { k: 'ground', v: 8, t: 'Destroy 8 Ground Targets' } },
    { n: 'Harbour Raid', d: 'Sink the boats in the harbour.', real: 'harbour', len: 130, diff: 1.15, obj: { k: 'boats', v: 6, t: 'Sink 6 Boats' } },
    { n: 'Island Hop', d: 'Guns guard every island.', real: 'islandhop', len: 140, diff: 1.3, obj: { k: 'combo', v: 8, t: 'Reach a x8 Combo' } },
    { n: 'Storm Front', d: 'Their interceptors scramble in force.', real: 'stormfront', len: 150, diff: 1.45, obj: { k: 'air', v: 45, t: 'Down 45 Aircraft' } },
    { n: 'Leviathan', d: 'Sink the flagship of their fleet.', real: 'leviathan', len: 120, diff: 1.6, boss: 'levi', obj: { k: 'hits', v: 6, t: 'Take 6 Hits or Fewer' } },
  ],
  [
    { n: 'Dust Devils', d: 'Armour columns hold the canyon roads.', real: 'redrock', len: 130, diff: 1.7, obj: { k: 'ground', v: 18, t: 'Destroy 18 Ground Targets' } },
    { n: 'Black Gold', d: 'Burn the oil field and its guards.', real: 'blackgold', len: 140, diff: 1.85, obj: { k: 'fuel', v: 10, t: 'Destroy 10 Fuel Tanks' } },
    { n: 'Mesa Run', d: 'Run the canyon under heavy flak.', real: 'mesarun', len: 150, diff: 2, obj: { k: 'combo', v: 12, t: 'Reach a x12 Combo' } },
    { n: 'Sandstorm', d: 'Their bombers are up. Bring them down.', real: 'sandstorm', len: 155, diff: 2.15, obj: { k: 'air', v: 60, t: 'Down 60 Aircraft' } },
    { n: 'Black Talon', d: 'Bring down their stealth flagship.', real: 'blacktalon', len: 125, diff: 2.3, boss: 'vex', obj: { k: 'hits', v: 5, t: 'Take 5 Hits or Fewer' } },
  ],
  [
    { n: 'White Out', d: 'Push across the frozen coast.', real: 'whiteout', len: 140, diff: 2.4, obj: { k: 'ground', v: 22, t: 'Destroy 22 Ground Targets' } },
    { n: 'Ice Breakers', d: 'Sink the icebreaker convoy.', real: 'icebreak', len: 145, diff: 2.55, obj: { k: 'boats', v: 10, t: 'Sink 10 Boats' } },
    { n: 'Glacier Gate', d: 'Break the outer guns of the fortress.', real: 'glacier', len: 155, diff: 2.7, obj: { k: 'combo', v: 15, t: 'Reach a x15 Combo' } },
    { n: 'Aurora', d: 'Their best aces fly tonight.', real: 'aurora', len: 160, diff: 2.85, obj: { k: 'air', v: 70, t: 'Down 70 Aircraft' } },
    { n: 'The Iron Crown', d: 'Destroy their command fortress.', real: 'ironcrown', len: 130, diff: 3, boss: 'crown', obj: { k: 'hits', v: 4, t: 'Take 4 Hits or Fewer' } },
  ],
  [
    { n: 'Blue Water', d: 'Their fleet gathers far out at sea.', biome: 'ocean', len: 140, diff: 3.1, obj: { k: 'boats', v: 10, t: 'Sink 10 Boats' } },
    { n: 'Picket Line', d: 'Their fighters screen the fleet.', biome: 'ocean', len: 155, diff: 3.18, obj: { k: 'air', v: 70, t: 'Down 70 Aircraft' } },
    { n: 'Island Guns', d: 'Silence the guns on the reefs.', biome: 'ocean', len: 145, diff: 3.26, obj: { k: 'ground', v: 20, t: 'Destroy 20 Ground Targets' } },
    { n: 'Deep Patrol', d: 'Hunt them across the open sea.', biome: 'ocean', len: 150, diff: 3.34, obj: { k: 'combo', v: 16, t: 'Reach a x16 Combo' } },
    { n: 'Carrier Group', d: 'Sink the escorts around the carrier.', biome: 'ocean', len: 155, diff: 3.42, obj: { k: 'boats', v: 14, t: 'Sink 14 Boats' } },
    { n: 'Valiant', d: 'Bring down their flying carrier.', biome: 'ocean', len: 120, diff: 3.5, boss: 'carrier', bossN: 'EDS Valiant', obj: { k: 'hits', v: 5, t: 'Take 5 Hits or Fewer' } },
  ],
  [
    { n: 'Outer Districts', d: 'Fight through the edge of the city.', biome: 'city', len: 145, diff: 3.58, obj: { k: 'ground', v: 26, t: 'Destroy 26 Ground Targets' } },
    { n: 'Skyline', d: 'Their interceptors rise from the towers.', biome: 'city', len: 160, diff: 3.66, obj: { k: 'air', v: 75, t: 'Down 75 Aircraft' } },
    { n: 'River Crossing', d: 'Sink the gunboats on the river.', biome: 'city', len: 145, diff: 3.74, obj: { k: 'boats', v: 6, t: 'Sink 6 Boats' } },
    { n: 'Rooftops', d: 'Run the streets under heavy flak.', biome: 'city', len: 150, diff: 3.82, obj: { k: 'combo', v: 18, t: 'Reach a x18 Combo' } },
    { n: 'Government Quarter', d: 'Break the last guns before the flagship.', biome: 'city', len: 155, diff: 3.9, obj: { k: 'ground', v: 32, t: 'Destroy 32 Ground Targets' } },
    { n: 'Requiem', d: 'Their flagship guards the capital.', biome: 'city', len: 125, diff: 3.98, boss: 'requiem', bossN: 'Requiem', obj: { k: 'hits', v: 4, t: 'Take 4 Hits or Fewer' } },
  ],
  [
    { n: 'Ash Fields', d: 'Cross the burning hills.', biome: 'ash', len: 145, diff: 4.06, obj: { k: 'ground', v: 26, t: 'Destroy 26 Ground Targets' } },
    { n: 'Fuel Line', d: 'Burn the fuel that feeds the site.', biome: 'ash', len: 145, diff: 4.14, obj: { k: 'fuel', v: 10, t: 'Destroy 10 Fuel Tanks' } },
    { n: 'Lava Run', d: 'Fly low through the fire.', biome: 'ash', len: 150, diff: 4.22, obj: { k: 'combo', v: 20, t: 'Reach a x20 Combo' } },
    { n: 'Hive Wings', d: 'They fly our own shapes against us.', biome: 'ash', len: 160, diff: 4.3, obj: { k: 'air', v: 80, t: 'Down 80 Aircraft' } },
    { n: 'The Vaults', d: 'Break open the Black Site.', biome: 'ash', len: 155, diff: 4.38, obj: { k: 'ground', v: 32, t: 'Destroy 32 Ground Targets' } },
    { n: 'Project Ash', d: 'They built it from our dead. End it.', biome: 'ash', len: 130, diff: 4.46, boss: 'ash', bossN: 'Project Ash', obj: { k: 'hits', v: 4, t: 'Take 4 Hits or Fewer' } },
  ],
];

// Enemy types. hp scales with mission difficulty
const FOES = {
  drone: { spr: 'mig15', model: 'Bob', tex: 'bob_orange', len: 3.2, hp: 14, val: 40, xp: 6, r: 1.5 },
  dart: { spr: 'mig29', model: 'Dispatcher', tex: 'dispatcher_purple', len: 3.6, hp: 10, val: 45, xp: 6, r: 1.5 },
  gunship: { spr: 'f4', model: 'Challenger', tex: 'challenger_green', len: 4.6, hp: 45, val: 110, xp: 14, r: 2 },
  bomber: { spr: 'a10', model: 'Omen', tex: 'omen_orange', len: 6.2, hp: 120, val: 260, xp: 30, r: 2.8 },
  disc: { spr: 'typhoon', model: 'Pancake', tex: 'pancake_orange', len: 5, hp: 80, val: 200, xp: 24, r: 2.4 },
  ace: { spr: 'su27', model: 'Zenith', tex: 'zenith_red', len: 4.6, hp: 60, val: 180, xp: 22, r: 2 },
  heavy: { spr: 'f14', model: 'Insurgent', tex: 'insurgent_red', len: 8, hp: 420, val: 900, xp: 90, r: 3.8 },
};
const GROUNDS = {
  // 0.17.0 (Jacob: "battle trains, giant boats, ground fortresses with turrets and mechs and little tiny soldiers")
  loco: { hp: 170, val: 650, xp: 30, r: 2.6 }, gcar: { hp: 110, val: 420, xp: 22, r: 2.6 },
  cruiser: { hp: 460, val: 1600, xp: 70, r: 6 }, soldier: { hp: 3, val: 30, xp: 1, r: .55 },
  aa: { hp: 30, val: 120, xp: 10, r: 1.6 },
  quad: { hp: 55, val: 200, xp: 16, r: 1.9 },
  tank: { hp: 22, val: 90, xp: 8, r: 1.5 },
  truck: { hp: 12, val: 60, xp: 4, r: 1.3 },
  fuel: { hp: 22, val: 110, xp: 5, r: 2 },
  bunker: { hp: 90, val: 320, xp: 20, r: 2.7 },
  radar: { hp: 40, val: 240, xp: 14, r: 2 },
  boat: { hp: 30, val: 140, xp: 10, r: 1.8 },
  gunboat: { hp: 70, val: 260, xp: 18, r: 2.4 },
  cargo: { hp: 160, val: 600, xp: 34, r: 3.6 },
  factory: { hp: 130, val: 420, xp: 24, r: 3.4 },
  hangar: { hp: 150, val: 460, xp: 26, r: 3.6 },
  depot: { hp: 70, val: 240, xp: 14, r: 2.4 },
  silo: { hp: 90, val: 300, xp: 18, r: 2.6 },
  wind: { hp: 30, val: 100, xp: 6, r: 2 },
  mech: { hp: 30, val: 150, xp: 10, r: 1.7 },
  walker: { hp: 60, val: 240, xp: 16, r: 1.9 },
  mammoth: { hp: 160, val: 520, xp: 30, r: 2.8 },
  stealth: { hp: 40, val: 200, xp: 14, r: 1.8 },
  containers: { hp: 40, val: 160, xp: 8, r: 2.4 },
  generator: { hp: 110, val: 380, xp: 22, r: 2.8 },
  chimney: { hp: 90, val: 300, xp: 16, r: 2.2 },
  lander: { hp: 120, val: 420, xp: 24, r: 3 },
  solar: { hp: 26, val: 120, xp: 6, r: 2.2 },
  platform: { hp: 140, val: 460, xp: 26, r: 3.8 },
  bld: { hp: 13, val: 100, xp: 3, r: 3 },
};
// ---- the look: customisation, per ship. c = colour, price in credits, lv = pilot level to unlock ----
const LOOKS = {
  paint: [
    { k: 'stock', n: 'Factory', c: null, price: 0 }, { k: 'void', n: 'Void', c: 0x23262d, price: 300 }, { k: 'bone', n: 'Bone', c: 0xe6dfcf, price: 300 },
    { k: 'ember', n: 'Ember', c: 0xd0461c, price: 500 }, { k: 'acid', n: 'Acid', c: 0x7cc52c, price: 500 }, { k: 'abyss', n: 'Abyss', c: 0x2a49c8, price: 500 },
    { k: 'blood', n: 'Blood Moon', c: 0x8e1420, price: 900, lv: 4 }, { k: 'ice', n: 'Glacier', c: 0x9fd8ee, price: 900, lv: 4 },
    { k: 'gold', n: 'Royal Gold', c: 0xd9a63a, price: 2500, lv: 8 }, { k: 'onyx', n: 'Onyx', c: 0x0f1012, price: 2500, lv: 10, mix: .85 },
  ],
  // shaders: Destiny-style patterns over the hull, in the hull paint and the trim colour; some glow in the ship's glow colour
  pat: [
    { k: 'none', n: 'Clean', price: 0 }, { k: 'splinter', n: 'Splinter Camo', price: 600 }, { k: 'digital', n: 'Digital Camo', price: 600 },
    { k: 'tiger', n: 'Tiger', price: 900, lv: 2 }, { k: 'fade', n: 'Two-Tone Fade', price: 700, lv: 2 }, { k: 'chevron', n: 'Chevron', price: 900, lv: 3 },
    { k: 'carbon', n: 'Carbon Weave', price: 1200, lv: 4, met: .55 }, { k: 'hex', n: 'Hex Plate', price: 1200, lv: 4 }, { k: 'worn', n: 'Battle Worn', price: 1000, lv: 3, met: .6 },
    { k: 'marble', n: 'Marble', price: 2000, lv: 6 }, { k: 'circuit', n: 'Live Circuit', price: 2500, lv: 7, glow: 1 }, { k: 'runes', n: 'Alien Runes', price: 3500, lv: 9, glow: 1 },
    { k: 'untouched', n: 'Untouched', ach: 'untouched', glow: 1 }, { k: 'overload', n: 'Overload', ach: 'overload', glow: 1 }, { k: 'sovereign', n: 'Sovereign', ach: 'sovereign', glow: 1 },
    { k: 'shepherd', n: 'Shepherd', ach: 'rescuer', glow: 1 }, { k: 'fracture', n: 'Fracture', ach: 'breaker', glow: 1 }, { k: 'gilded', n: 'Gilded', ach: 'goldchain' },
  ],
  fin: [
    { k: 'stock', n: 'Factory', price: 0 }, { k: 'matte', n: 'Matte', r: .85, m: .12, price: 400 }, { k: 'gloss', n: 'Gloss', r: .34, m: .2, env: .5, price: 600 },
    { k: 'chrome', n: 'Chrome', r: .32, m: 1, env: .85, price: 1800, lv: 6 }, { k: 'stealth', n: 'Stealth', r: .9, m: .2, dk: .45, price: 1500, lv: 5 },
  ],
  glow: [
    { k: 'ship', n: 'Factory', price: 0 }, { k: 'cyan', n: 'Cyan', c: 0x46c8ff, price: 400 }, { k: 'lime', n: 'Lime', c: 0x9cff6a, price: 400 },
    { k: 'ember', n: 'Ember', c: 0xff9a3c, price: 400 }, { k: 'violet', n: 'Violet', c: 0xb07bff, price: 400 }, { k: 'teal', n: 'Teal', c: 0x2fffd0, price: 700, lv: 3 },
    { k: 'crimson', n: 'Crimson', c: 0xff3b3b, price: 900, lv: 5 }, { k: 'solar', n: 'Solar', c: 0xffd24a, price: 900, lv: 5 }, { k: 'white', n: 'White Star', c: 0xeaf6ff, price: 2000, lv: 9 },
  ],
  trim: [
    { k: 'gun', n: 'Gunmetal', c: 0x3b434b, price: 0 }, { k: 'hull', n: 'Match Hull', c: null, price: 200 }, { k: 'black', n: 'Black', c: 0x16181b, price: 300 },
    { k: 'bone', n: 'Bone', c: 0xcfc6b0, price: 300 }, { k: 'copper', n: 'Copper', c: 0xb0683a, price: 700, lv: 3 }, { k: 'brass', n: 'Brass', c: 0xc9a24a, price: 1200, lv: 6 },
  ],
  trail: [
    { k: 'none', n: 'None', price: 0 }, { k: 'ion', n: 'Ion', price: 600 }, { k: 'comet', n: 'Comet', price: 900, lv: 3 },
    { k: 'embers', n: 'Embers', price: 1200, lv: 5 }, { k: 'prism', n: 'Prism', price: 3000, lv: 10 },
  ],
};
// ---- Styles (0.15.0, Jacob: "instead of picking paints and finishes separately you make a bunch of randomized ones,
// make a lot. mix textures and colours like you did in crumple zone"): 120 ready-made paint jobs, each a whole look (hull
// colour, shader, finish, glow, trim) from one of six families, all free. Colours are free-form ('x' + hex), not just the shop's.
const LIV_FAM = {
  Military: { h: [[70, 110], [30, 45], [200, 220], [0, 360]], s: [.12, .32], l: [.22, .42], pat: ['splinter', 'digital', 'worn', 'tiger', 'none'], fin: ['matte', 'stealth', 'stock'], glow: [[25, 45], [90, 130]], trim: 'dark',
    w: ['Ranger', 'Desert', 'Ghost', 'Grunt', 'Recon', 'Warden', 'Scout', 'Trench', 'Ironside', 'Outpost'] },
  Racing: { h: [[0, 360]], s: [.72, .95], l: [.42, .55], pat: ['chevron', 'fade', 'tiger', 'none', 'hex'], fin: ['gloss', 'gloss', 'chrome'], glow: [[0, 360]], trim: 'contrast',
    w: ['Apex', 'Blitz', 'Redline', 'Nitro', 'Turbo', 'Podium', 'Slipstream', 'Velocity', 'Checker', 'Overdrive'] },
  Neon: { h: [[0, 360]], s: [.15, .4], l: [.06, .14], pat: ['circuit', 'hex', 'runes', 'carbon'], fin: ['gloss', 'stealth'], glow: [[0, 360]], trim: 'glow',
    w: ['Synth', 'Pulse', 'Hacker', 'Midnight', 'Voltage', 'Laser', 'Static', 'Grid', 'Signal', 'Arcade'] },
  Luxury: { h: [[38, 50], [0, 360], [30, 40]], s: [.05, .65], l: [.12, .78], pat: ['marble', 'carbon', 'none', 'fade'], fin: ['chrome', 'gloss'], glow: [[40, 55], [190, 210]], trim: 'gold',
    w: ['Sovereign', 'Regent', 'Velvet', 'Monarch', 'Gilt', 'Opal', 'Empress', 'Baron', 'Prestige', 'Crown'] },
  Alien: { h: [[260, 320], [160, 190], [90, 140]], s: [.45, .85], l: [.18, .45], pat: ['runes', 'marble', 'hex', 'circuit', 'fade'], fin: ['gloss', 'chrome', 'stock'], glow: [[150, 330]], trim: 'contrast',
    w: ['Hive', 'Nebula', 'Spore', 'Xeno', 'Rift', 'Void', 'Chitin', 'Psionic', 'Swarm', 'Eclipse'] },
  Hazard: { h: [[45, 60], [15, 30], [0, 10]], s: [.8, 1], l: [.45, .55], pat: ['chevron', 'worn', 'digital', 'splinter'], fin: ['matte', 'stock', 'gloss'], glow: [[0, 60]], trim: 'black',
    w: ['Hazard', 'Wrecker', 'Inferno', 'Hornet', 'Caution', 'Furnace', 'Molten', 'Riot', 'Breaker', 'Scorch'] },
};
const LIV_N2 = ['Strike', 'Fang', 'Storm', 'Edge', 'Wing', 'Spear', 'Talon', 'Halo', 'Comet', 'Shard', 'Fury', 'Nova'];
function hslHex(h, s, l) { return new THREE.Color().setHSL(((h % 360) + 360) % 360 / 360, s, l).getHex() }
function livHex(c) { return 'x' + c.toString(16).padStart(6, '0') }
function genLivery(r, fam) {
  const F = LIV_FAM[fam], rr = (a) => a[0] + (a[1] - a[0]) * r(), pk = a => a[M.floor(r() * a.length)];
  const hr = pk(F.h), h = rr(hr), sat = rr(F.s), lum = rr(F.l), paint = hslHex(h, sat, lum), gh = rr(pk(F.glow)), glow = hslHex(gh, 1, .6);
  const trim = F.trim === 'dark' ? hslHex(h, sat * .6, lum * .45) : F.trim === 'black' ? 0x141518 : F.trim === 'gold' ? (r() < .5 ? 0xc9a24a : 0xe8e2d4)
    : F.trim === 'glow' ? hslHex(gh, .9, .45) : hslHex(h + 150 + r() * 60, M.min(1, sat + .1), lum > .45 ? .12 : .82);
  return { paint: livHex(paint), pat: pk(F.pat), fin: pk(F.fin), glow: livHex(glow), trim: livHex(trim) };
}
LOOKS.livery = (() => { const r = RNG(90210), out = [], used = {}; const fams = Object.keys(LIV_FAM);
  for (let i = 0; i < 120; i++) { const fam = fams[i % fams.length], F = LIV_FAM[fam]; let n; do n = F.w[M.floor(r() * F.w.length)] + ' ' + LIV_N2[M.floor(r() * LIV_N2.length)]; while (used[n]); used[n] = 1;
    out.push({ k: 'lv' + i, n, fam, set: genLivery(r, fam), price: 0 }) } return out })();
const LOOK_CATS = [['livery', 'Styles'], ['paint', 'Hull'], ['pat', 'Shader'], ['fin', 'Finish'], ['glow', 'Glow'], ['trim', 'Trim'], ['trail', 'Trail']];
// ---- story: short comms lines, one at a time ----
// 0.9.8 rewrite (Jacob: "more serious"). Modelled on Ace Combat's radio storytelling: the war is told through the other
// side's radio, terse and professional, and you hear what each of your victories costs them. No jokes.
// HIVE: the collective that sent you; cold, certain, never cruel for its own sake. EARTH: Gen. Halloran, Earth Defence
// Command (s = start, b = before the boss or final wave) and Overwatch, the airborne controller (m = halfway, w = won).
const STORY = [
  [
    { s: ['HIVE', 'Scout. Their coast lies open. Begin.'], m: ['EARTH', 'Overwatch, all units. Unknown contact, low over the beach.'], b: ['EARTH', 'This is Halloran. Gunships, intercept. Keep it off the mainland.'], w: ['HIVE', 'They have seen you. Let them fear.'] },
    { s: ['HIVE', 'Their boats carry fuel inland. Sink them.'], m: ['EARTH', 'Harbour is burning. Fireboats, get in there.'], b: ['HIVE', 'A heavy ship approaches. Hold your course.'], w: ['EARTH', 'Harbour lost. Pulling survivors back.'] },
    { s: ['EARTH', 'All coastal batteries, weapons free.'], m: ['HIVE', 'Their guns track slowly. You do not.'], b: ['EARTH', 'It is past the islands. Everything we have, now.'], w: ['HIVE', 'The islands are silent. Move on.'] },
    { s: ['EARTH', 'Scramble every interceptor we have left.'], m: ['HIVE', 'They send numbers. Numbers are not enough.'], b: ['EARTH', 'Eagle flight, engage. Bandit low, heading north.'], w: ['EARTH', 'Eagle flight is gone. All of them.'] },
    { s: ['HIVE', 'Their flagship guards the coast. Break it.'], m: ['EARTH', 'Leviathan, contact bearing south. Coming straight in.'], b: ['EARTH', 'Leviathan, all batteries. Fire at will.'], w: ['HIVE', 'The coast is open. Go inland.'] },
  ],
  [
    { s: ['HIVE', 'The badlands feed their war. Burn the roads.'], m: ['EARTH', 'Convoy under attack. Scatter the trucks.'], b: ['EARTH', 'Gunship inbound. Hold the supply line.'], w: ['HIVE', 'Their columns are broken.'] },
    { s: ['HIVE', 'Fire their fuel. Their machines will starve.'], m: ['EARTH', 'Fuel farm is burning. We cannot stop it.'], b: ['EARTH', 'Protect the main tanks. Whatever it costs.'], w: ['EARTH', 'Oil field lost. Rationing starts tonight.'] },
    { s: ['EARTH', 'Flak batteries, fill that canyon.'], m: ['HIVE', 'Fly low. Let their guns waste themselves.'], b: ['EARTH', 'It is in the canyon. Close the gate.'], w: ['HIVE', 'The canyon is ours.'] },
    { s: ['EARTH', 'Bombers, go. Hit the landing site.'], m: ['HIVE', 'They strike at our landing site. Stop them.'], b: ['EARTH', 'Escorts, stay with the bombers.'], w: ['EARTH', 'Bomber wing is down. No chutes.'] },
    { s: ['EARTH', 'Black Talon, you are cleared. Bring it down.'], m: ['HIVE', 'Their finest pilot hunts you. Let it come.'], b: ['EARTH', 'Black Talon, engage. You are all we have.'], w: ['HIVE', 'Their best has fallen. Only the north remains.'] },
  ],
  [
    { s: ['HIVE', 'The frozen north. Their last stronghold.'], m: ['EARTH', 'Contact over the ice shelf. It found us.'], b: ['EARTH', 'Gunships, hold the coast. No retreat.'], w: ['HIVE', 'The coast is ours. Press on.'] },
    { s: ['HIVE', 'Icebreakers keep their fortress fed. Sink them.'], m: ['EARTH', 'Convoy hit. We are losing the icebreakers.'], b: ['EARTH', 'Last ship carries the reactor cores. Protect it.'], w: ['EARTH', 'Convoy gone. The fortress is on its own.'] },
    { s: ['EARTH', 'Hold the gate. Nothing gets through.'], m: ['HIVE', 'The gate weakens. Keep striking.'], b: ['EARTH', 'It is at the gate. All guns on it.'], w: ['HIVE', 'The gate is open.'] },
    { s: ['EARTH', 'Every pilot we have left. Take off.'], m: ['HIVE', 'Their finest. Still not enough.'], b: ['EARTH', 'Lead flight engaging. Good luck, everyone.'], w: ['EARTH', 'All flights down. Overwatch is alone up here.'] },
    { s: ['HIVE', 'The Iron Crown. Break it and this world is ours.'], m: ['EARTH', 'Crown, it is coming. Seal the doors.'], b: ['EARTH', 'All Crown batteries. We do not surrender.'], w: ['HIVE', 'The Crown has fallen. Yet their sky still fills.'] },
  ],
  [
    { s: ['HIVE', 'The Crown has fallen, yet their sky fills. Look up.'], m: ['EARTH', 'This is Halloran. The fleet is airborne. All of it.'], b: ['EARTH', 'Hold the sea lanes.'], w: ['HIVE', 'Their boats burn. The fleet moves on.'] },
    { s: ['EARTH', 'Fighters up. Screen the fleet.'], m: ['HIVE', 'So many wings. So little time.'], b: ['EARTH', 'Keep them off the carrier.'], w: ['HIVE', 'Their screen is thin now.'] },
    { s: ['HIVE', 'Guns on every reef. They wait for us.'], m: ['EARTH', 'Island batteries, open fire.'], b: ['EARTH', 'Hold the reefs.'], w: ['HIVE', 'The reefs are quiet.'] },
    { s: ['EARTH', 'The scout is in open water. Hunt it.'], m: ['HIVE', 'Fast and low. Never stop.'], b: ['EARTH', 'Close the net.'], w: ['HIVE', 'The net is broken.'] },
    { s: ['EARTH', 'Valiant, launch everything. It is the last carrier we have.'], m: ['HIVE', 'Its escorts first. Then the deck.'], b: ['EARTH', 'Escorts, protect Valiant.'], w: ['HIVE', 'A carrier approaches. Be ready.'] },
    { s: ['HIVE', 'A ship that carries ships. Break its deck.'], m: ['EARTH', 'Valiant, all fighters away.'], b: ['EARTH', 'Valiant, all batteries.'], w: ['HIVE', 'Their carrier is gone. Their capital is next.'] },
  ],
  [
    { s: ['EARTH', 'All units, fall back to the capital.'], m: ['HIVE', 'Their city. Their last light.'], b: ['EARTH', 'Hold the outer districts.'], w: ['EARTH', 'Outer districts lost.'] },
    { s: ['EARTH', 'Every interceptor we have. Get them up.'], m: ['HIVE', 'They rise from the towers.'], b: ['EARTH', 'Protect the skyline.'], w: ['HIVE', 'Their sky is empty.'] },
    { s: ['EARTH', 'Gunboats, hold the river.'], m: ['HIVE', 'The river runs to their heart.'], b: ['EARTH', 'Do not let it cross.'], w: ['HIVE', 'The river is ours.'] },
    { s: ['HIVE', 'Low between the towers, little one.'], m: ['EARTH', 'Rooftop guns, track it.'], b: ['EARTH', 'It is in the streets.'], w: ['HIVE', 'The streets are open.'] },
    { s: ['EARTH', 'Requiem, rise. Cover the Quarter.'], m: ['HIVE', 'Their rulers hide here.'], b: ['EARTH', 'Last line. Hold.'], w: ['EARTH', 'Requiem is holding.'] },
    { s: ['EARTH', 'Requiem rises over the capital. If it falls, the city falls.'], m: ['HIVE', 'Their flagship guards their heart.'], b: ['EARTH', 'Requiem, main battery. Fire on the scout.'], w: ['HIVE', 'The city is open. One ship remains.'] },
  ],
  [
    { s: ['HIVE', 'A signal from the burning hills. Our own kind.'], m: ['EARTH', 'Black Site, seal the vaults.'], b: ['EARTH', 'Hold the ash fields.'], w: ['HIVE', 'The hills burn brighter.'] },
    { s: ['HIVE', 'Their fuel runs to the site. Cut it.'], m: ['EARTH', 'Protect the fuel line.'], b: ['EARTH', 'Keep the tanks full.'], w: ['HIVE', 'The site is starving.'] },
    { s: ['HIVE', 'Through the fire. Do not slow.'], m: ['EARTH', 'It is flying through the lava.'], b: ['EARTH', 'Nothing lives down there.'], w: ['HIVE', 'Something does.'] },
    { s: ['EARTH', 'Launch the copies.'], m: ['HIVE', 'They fly our shapes. Hollow things.'], b: ['EARTH', 'Hive wings, engage.'], w: ['HIVE', 'Only echoes. Keep going.'] },
    { s: ['HIVE', 'The vaults. Open them.'], m: ['EARTH', 'Wake the project.'], b: ['EARTH', 'Project Ash is cleared for launch.'], w: ['HIVE', 'They have woken something.'] },
    { s: ['HIVE', 'They built it from our dead. End it.'], m: ['EARTH', 'Project Ash is engaging. Stay clear of it.'], b: ['HIVE', 'It wears our shape. Burn it.'], w: ['HIVE', 'It is done. This world is ours. Rest now, little one.'] },
  ],
];
// overheard when something big goes up, and when you're hurt
const CHATTER = { boom: [['EARTH', 'Depot is gone. Secondary explosions.'], ['EARTH', 'Fuel tanks hit. Get clear of the fire.'], ['EARTH', 'Command post down. Switching to backup.'], ['EARTH', 'Hangars destroyed. Nothing left to launch.'], ['EARTH', 'Base is lost. Fall back.']],
  hurt: [['HIVE', 'You are damaged. Break off. Recover.'], ['HIVE', 'Your shell is failing. Evade.']],
  boss: [['EARTH', 'Hull breach. Keep firing.'], ['HIVE', 'It weakens. Finish it.']],
  gauntlet: [['HIVE', 'They will not stop coming. Neither will you.'], ['HIVE', 'They think they can beat you. Show them what they are up against.']] };
const TIPS = [
  'Drag anywhere to fly. Guns fire while your finger is down.',
  'Double tap or press Roll to dodge. Nothing can hit you mid-roll.',
  'Line a target up ahead and your guns lock on and converge.',
  'Quick kills build a combo. Bigger combos pay more.',
  'Obliterate charges as you fight. Hit it for double fire rate.',
  'The Nova Storm is a wave. It clears shots and hits everything ahead.',
  'Hull heals a few seconds after the last hit. Break off when the screen goes red.',
  'Orange crate: Overcharge. Blue: Aegis. Green: Wingmen. Red: Nova Storm.',
  'Ground targets pay well. Fuel tanks take their neighbours with them.',
  'Reactor upgrades speed up every weapon.',
  'Each level gives a perk point. Resetting perks is free.',
  'Replay missions for missed stars and more credits.',
];
// Studio test build (Jacob: "unlock everything so I can test it all ... at max graphics"): only on this computer's own
// server (localhost / 127.0.0.1), never on the website or in the app. Open http://localhost:8741/?unlock once.
if (/[?&]unlock\b/.test(location.search) && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  S.lv = MAX_LV; S.pts = M.max(S.pts, 60); S.cr = M.max(S.cr, 9999999); S.bombs = M.max(S.bombs, 9); S.tut = 1; if (!S.name) S.name = 'Raven';
  for (const k of JET_ORDER) S.jets[k] = { a: 5, s: 5, e: 5, r: 5 };
  for (const k in ARMS) S.arms[k] = 5;
  for (let s = 0; s < SECTORS.length; s++) { S.prog[s] = MISSIONS[s].length; for (let i = 0; i < MISSIONS[s].length; i++) S.stars[s + '-' + i] = M.max(S.stars[s + '-' + i] || 0, 3) }
  for (const c in LOOKS) for (const it of LOOKS[c]) S.lookOwn[c + ':' + it.k] = 1;
  S.eq.s = S.eq.s || 'homing'; S.eq.u = S.eq.u || 'drones';
  S.set.q = 'high'; save();
}
// Jacob: "I forgot all about secondary weapons, I haven't used any of them". Owning one didn't mean flying with it, so once,
// every save gets its best owned Secondary and Support put on (they fire and work on their own); Unequip still works after
if (!S.eqAuto) { for (const sl of ['s', 'u']) if (!S.eq[sl]) { const own = ARM_ORDER[sl].filter(k => S.arms[k]); if (own.length) S.eq[sl] = own[own.length - 1] } S.eqAuto = 1; save() }
