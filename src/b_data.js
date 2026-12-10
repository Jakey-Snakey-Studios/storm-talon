// ================= game data =================
// Jets: each has 4 upgrade tracks (Armour, Shield, Engine, Reactor), 5 levels each
const JETS = {
  talon: { name: 'Talon', cls: 'Strike Fighter', spr: 'silverwing', model: 'Striker', tex: 'striker_blue', len: 4.6, hp: 100, sh: 60, spd: 1, bombs: 3, price: 0, lv: 1, perk: 'Balanced and forgiving.', tier: 1 },
  hornet: { name: 'Hornet', cls: 'Carrier Fighter', spr: 'vtolglider', model: 'Bob', tex: 'bob_orange', len: 4.2, hp: 80, sh: 70, spd: 1.22, bombs: 3, price: 9000, lv: 4, perk: 'Fast. Roll recharges 30% quicker.', tier: 2, rollK: .7 },
  rhino: { name: 'Rhino', cls: 'Heavy Striker', spr: 'deathrow', model: 'Spitfire', tex: 'spitfire_red', len: 5, hp: 165, sh: 90, spd: .88, bombs: 5, price: 16000, lv: 7, perk: 'Tough. +25% missile and rocket damage.', tier: 2, secK: 1.25 },
  wraith: { name: 'Wraith', cls: 'Stealth Ace', spr: 'sonicwing', model: 'Zenith', tex: 'zenith_red', len: 4.8, hp: 130, sh: 120, spd: 1.14, bombs: 4, price: 32000, lv: 11, perk: '+15% gun damage. Drive fills 25% faster.', tier: 3, priK: 1.15, odK: 1.25 },
};
const JET_ORDER = ['talon', 'hornet', 'rhino', 'wraith'];
const TRACKS = [
  { k: 'a', name: 'Armour', ic: '🛡', d: '+15% hull per level' },
  { k: 's', name: 'Shield', ic: '🔷', d: '+18% shield and faster recharge' },
  { k: 'e', name: 'Engine', ic: '🔥', d: '+6% speed per level' },
  { k: 'r', name: 'Reactor', ic: '⚙', d: '+6% fire rate per level' },
];
const trackCost = (jet, lvl) => M.round((300 + lvl * lvl * 330) * (1 + (JETS[jet].tier - 1) * .4) / 50) * 50;

// Weapons: primary (guns), secondary (missiles and bombs), support
const ARMS = {
  vulcan: { slot: 'p', name: 'Vulcan Cannon', ic: '⁞', d: 'Fast twin stream of cannon rounds. More barrels each level.', price: 0, lv: 1 },
  laser: { slot: 'p', name: 'Pulse Laser', ic: '┃', d: 'Slow, heavy laser bolts that punch through targets.', price: 4500, lv: 3 },
  scatter: { slot: 'p', name: 'Scatter Gun', ic: '⋔', d: 'Wide spread of shot. Great against swarms.', price: 6500, lv: 5 },
  plasma: { slot: 'p', name: 'Plasma Lance', ic: '◉', d: 'Big plasma orbs that burst on impact.', price: 14000, lv: 9 },
  homing: { slot: 's', name: 'Homing Missiles', ic: '➶', d: 'Missiles that hunt the nearest target.', price: 3000, lv: 2 },
  rockets: { slot: 's', name: 'Cluster Rockets', ic: '⇈', d: 'Straight rockets with a blast that hits a group.', price: 5000, lv: 4 },
  bombs: { slot: 's', name: 'Ground Bombs', ic: '▼', d: 'Heavy bombs that wreck tanks, guns and ships below.', price: 6000, lv: 6 },
  drones: { slot: 'u', name: 'Wing Drones', ic: '◈', d: 'Two drones fly beside you and shoot.', price: 7000, lv: 5 },
  barrier: { slot: 'u', name: 'Phase Barrier', ic: '◎', d: 'A bubble that soaks up shots every few seconds.', price: 9000, lv: 7 },
  magnet: { slot: 'u', name: 'Salvage Magnet', ic: '⊕', d: 'Pulls in credits from far away. +10% credits.', price: 4000, lv: 3 },
  nanites: { slot: 'u', name: 'Repair Nanites', ic: '✚', d: 'Slowly repairs your hull during a mission.', price: 8000, lv: 8 },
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
    { k: 'war', name: 'Warheads', d: '+15% missile, rocket and bomb damage per rank', max: 2, req: 2 },
    { k: 'crit', name: 'Overkill', d: '12% of hits do double damage', max: 1, req: 4 },
  ] },
  ace: { name: 'Ace', col: '#62d6ff', list: [
    { k: 'eva', name: 'Evasive', d: 'Roll recharges 12% faster per rank', max: 3, req: 0 },
    { k: 'aft', name: 'Afterburner', d: '+5% flight speed per rank', max: 2, req: 0 },
    { k: 'graze', name: 'Graze', d: 'Near misses fill your Drive meter', max: 2, req: 2 },
    { k: 'ghost', name: 'Ghost', d: 'Rolling clears nearby shots', max: 1, req: 4 },
  ] },
  eng: { name: 'Engineer', col: '#74f29b', list: [
    { k: 'hull', name: 'Bulwark', d: '+8% hull per rank', max: 3, req: 0 },
    { k: 'rech', name: 'Recharge', d: 'Shield recharges 20% faster per rank', max: 3, req: 0 },
    { k: 'salv', name: 'Salvager', d: '+8% credits per rank', max: 3, req: 2 },
    { k: 'pay', name: 'Extra Payload', d: '+1 Mega Bomb you can carry', max: 1, req: 4 },
  ] },
};
const perk = k => S.perks[k] || 0;
const branchPts = b => PERKS[b].list.reduce((a, p) => a + perk(p.k), 0);
const xpNeed = lv => M.round(400 + lv * 260 + lv * lv * 45);
const MAX_LV = 30;

// Sectors and missions
const SECTORS = [
  { name: 'Coastline', biome: 'coast', d: 'Islands, beaches and the enemy navy.', boss: 'Leviathan Battleship' },
  { name: 'Badlands', biome: 'desert', d: 'Canyons, oil fields and armour columns.', boss: 'The Black Talon' },
  { name: 'Frostline', biome: 'arctic', d: 'Frozen sea and the enemy fortress.', boss: 'The Iron Crown' },
];
const MISSIONS = [
  [
    { n: 'First Light', d: 'Clear the patrol over the beaches.', len: 110, diff: 1, obj: { k: 'ground', v: 8, t: 'Destroy 8 ground targets' } },
    { n: 'Harbour Raid', d: 'Hit the boats in the harbour.', len: 130, diff: 1.15, obj: { k: 'boats', v: 6, t: 'Sink 6 boats' } },
    { n: 'Island Hop', d: 'Gun emplacements guard the islands.', len: 140, diff: 1.3, obj: { k: 'combo', v: 8, t: 'Reach an x8 combo' } },
    { n: 'Storm Front', d: 'Their interceptors are coming in force.', len: 150, diff: 1.45, obj: { k: 'air', v: 45, t: 'Down 45 aircraft' } },
    { n: 'Leviathan', d: 'Sink the battleship leading their fleet.', len: 120, diff: 1.6, boss: 'levi', obj: { k: 'hull', v: 50, t: 'Finish with 50% hull' } },
  ],
  [
    { n: 'Dust Devils', d: 'Armour columns on the canyon roads.', len: 130, diff: 1.7, obj: { k: 'ground', v: 18, t: 'Destroy 18 ground targets' } },
    { n: 'Black Gold', d: 'Burn the oil field and its guards.', len: 140, diff: 1.85, obj: { k: 'fuel', v: 10, t: 'Blow up 10 fuel tanks' } },
    { n: 'Mesa Run', d: 'Fly the canyon under heavy flak.', len: 150, diff: 2, obj: { k: 'combo', v: 12, t: 'Reach an x12 combo' } },
    { n: 'Sandstorm', d: 'Bombers are heading for our lines.', len: 155, diff: 2.15, obj: { k: 'air', v: 60, t: 'Down 60 aircraft' } },
    { n: 'Black Talon', d: 'Bring down The Black Talon, their stealth flagship.', len: 125, diff: 2.3, boss: 'vex', obj: { k: 'hull', v: 50, t: 'Finish with 50% hull' } },
  ],
  [
    { n: 'White Out', d: 'Push across the frozen coast.', len: 140, diff: 2.4, obj: { k: 'ground', v: 22, t: 'Destroy 22 ground targets' } },
    { n: 'Ice Breakers', d: 'Sink the icebreaker convoy.', len: 145, diff: 2.55, obj: { k: 'boats', v: 10, t: 'Sink 10 boats' } },
    { n: 'Glacier Gate', d: 'Break the fortress outer guns.', len: 155, diff: 2.7, obj: { k: 'combo', v: 15, t: 'Reach an x15 combo' } },
    { n: 'Aurora', d: 'Their elite aces are flying tonight.', len: 160, diff: 2.85, obj: { k: 'air', v: 70, t: 'Down 70 aircraft' } },
    { n: 'The Iron Crown', d: 'Destroy the enemy command fortress.', len: 130, diff: 3, boss: 'crown', obj: { k: 'hull', v: 40, t: 'Finish with 40% hull' } },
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
  aa: { hp: 30, val: 120, xp: 10, r: 1.6 },
  quad: { hp: 55, val: 200, xp: 16, r: 1.9 },
  tank: { hp: 26, val: 90, xp: 8, r: 1.5 },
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
  mech: { hp: 55, val: 220, xp: 16, r: 1.7 },
};
const TIPS = [
  'Touch and drag anywhere to fly. Your guns fire while your finger is down; lift off to stop.',
  'Double tap or press Roll to dodge. You can\'t be hit while rolling.',
  'Kills in quick succession build a combo. Higher combos pay more credits.',
  'The Drive meter fills as you fight. Fire it for double fire rate and extra damage.',
  'A Mega Bomb wipes every enemy shot off the screen. Save one for emergencies.',
  'Your shield recharges if you avoid damage for a few seconds.',
  'Ground targets pay well. Fuel tanks blow up the things around them.',
  'Upgrade your Reactor to fire faster with every weapon.',
  'Each pilot level gives a perk point. You can reset perks for free in the Hangar.',
  'Replay missions to earn the stars you missed and farm credits.',
];
