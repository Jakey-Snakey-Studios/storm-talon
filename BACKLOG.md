# Storm Talon Backlog

Stage: Beta   Current version: 0.9.8
Goal: version 1.0 (Jacob, Dec 11, 2026: "I want the games to be finished, and at version 1.0").

## P1 (Before 1.0)
- [x] Jacob runs #bench on the iPad mini — passed with the iPad sign-off (Jacob, Dec 12: "The ipad testing is all good"); no numbers card sent
- [ ] Jacob's device sign-off: iPad mini passed (Jacob, Dec 12: "The ipad testing is all good"); the iPhone play from the Home Screen is not confirmed yet — Dec 11, release gate
- [ ] Offline check: play a mission with the network off after saving it in the Showcase's Offline Mode, then reload and confirm the pilot is kept — Dec 11, release gate

## P2 (Jacob Asked)
- [x] Serious story and radio, researched (0.9.8)
- [x] More buildings to destroy, with damaged and ruined states (0.9.8)
- [x] Terrain and environment pass: towns, arctic pines (0.9.8; more to come: shorelines, cliffs, farmland)
- [x] Real sounds, no "ting" (0.9.8)
- [x] Hangar picker jump; menus and text overhaul (0.9.8)

## P3 (Polish And Ideas)
- [x] (Passed, Jacob Dec 12) Jacob's iPad mini 6 check of 0.9.4 sideways: title, hangar and a mission in the Wide Stage column (cloud tests ran in Chrome with the iPad mini 6 size, 2x and touch; no WebKit or CPU throttle, the shared test machine was overloaded) — Dec 12
- [ ] Ops and HUD still pick phone/desktop styles from the window width, not the column; check they read well in the narrow computer column — Dec 12
- [ ] Draw calls still above the ~150 budget after 0.9.5 (busy test scene ~236; enemies ~120 of it): enemy planes still draw 4 paint parts plus engine flames each — see Proposals (shared planes)
- [ ] Old test pages (play.html, play3d.html, water.html, picks.html) still ship with the game; retire them once Jacob is done with them — tidy
- [ ] If Storm Talon goes to the App Store like Wreck Rally: Capacitor project, bundle ID, developer tools left out of the build, listing and screenshots — ask Jacob

## Proposals (Jacob To Decide)
- **Shared Planes (Instancing):** draw every enemy plane of one type, and all engine flames, in one go instead of one by one. Would bring busy fights to about the 150 draw-call budget on the iPad mini. Medium session; flap animation on enemy planes is lost (too small to see from above). — Dec 12
- **Real Fire Explosion Flipbook:** bake a Blender smoke-and-fire explosion seen from the game's top-down camera (the recipe proven in Major Invasion 0.9.3) and add a recorded sub-bass hit from the Sonniss library, so blasts look like rolling fire, not soft yellow puffs. Needs Jacob's laptop (Blender, Game Assets). Medium session. — Dec 12
- **Quiet Difficulty Helper:** like Panzer Dragoon Zwei, watch how a run is going (hits taken, lives lost) and gently thin enemy fire or toughness for a player who is struggling, without a menu, so Jakey can finish missions on his own. Small to medium session. — Dec 12

## Done
- [x] Feels funner: kill rhythm, no dead air, fewer glowing pickups (review: https://claude.ai/artifact/F4e6zmZUgsKhfRpbkouQLT) — Jacob, Dec 12 — 0.9.7
- [x] Bullets stop at enemies / lines and balls: hitscan tracers, no orb sprites, slimmer enemy fire — Jacob, Dec 12 — 0.9.6
- [x] Not dying fast enough: toughness and first-second damage — Jacob, Dec 12 — 0.9.6
- [x] Bad at the start, better later: fewer targets at the start, no point light, touch effects start at 75% — Jacob, Dec 12 — 0.9.6 (confirm with #bench on the iPad)
- [x] Ground vehicles with bad or no textures — Jacob, Dec 12 — 0.9.6
- [x] Choppy play: mid-fight shader builds, terrain hitches, draw calls — Jacob, Dec 12 — 0.9.5
- [x] Broken mech in the middle of the screen (walker robots in T-pose) — Jacob, Dec 12 — 0.9.5
- [x] Radio voices too robotic: re-recorded with Chatterbox — Jacob, Dec 12 — 0.9.5
- [x] Gunplay like Major Invasion (muzzle light, recoil, bloom, impacts, layered recorded shots) — Jacob, Dec 12 — 0.9.5
- [x] Menus and UI pass (title sublabels and status, grouped Settings) — Jacob, Dec 12 — 0.9.5
- [x] iPad landscape plays in the Wide Stage column (turn card is phones only) — 0.9.4
- [x] Title logo cut off on a computer ("ORM TALO"); now scales to fit at every size — Jacob, Dec 12 — 0.9.4
- [x] Narrow column with black bars on a PC: Wide Stage fills the window, play area unchanged — Jacob, Dec 12 — 0.9.4
- [x] Credits button over the title ship: menu raised, ship placed in clear sky — Jacob, Dec 12 — 0.9.4
- [x] "Earth Invasion" hard to read over the shoreline: dark plate and shadow — Jacob, Dec 12 — 0.9.4
- [x] Bigger explosions, hit-stop and low boom on big kills — 0.9.3
- [x] Still parts of ground units and enemy planes joined into one piece each: about 23% fewer draw calls in a busy test scene — 0.9.3
- [x] Meshy tank and SAM launcher repainted per biome (olive on the coast, winter grey in the arctic) — 0.9.3
- [x] Last 12 px hangar text raised to 13 px — 0.9.3
- [x] Meshy models in the game: tank, bunker, fuel tower, SAM launcher, patrol gunboat (perf checked at iPad mini and phone portrait) — 0.9.2
- [x] Automated QA pass at iPad mini 6 and iPhone 15 Pro portrait (title, hangar, settings, operations, mission, Credits, results, turn card, Showcase mode autopilot, texture memory), cloud browser with software graphics, no errors — 0.9.1
- [x] Hangar tabs see-through and cut off at the screen edges (laptop graphics check, Dec 11) — 0.9.1
- [x] Line across the sea at mission start and on the title (water pattern wrapped on screen) — 0.9.1
- [x] Title pilot chip hidden under the Showcase chip — 0.9.1
- [x] Settings: Button Side showed no pick; option text 12 px; Settings card phone-sized on iPad — 0.9.1
- [x] Graphics memory: duplicate and oversized pictures (about 111 MB down to about 47 MB of scene pictures on iPad) — 0.9.1
- [x] Version shown on the title and in Credits — 0.9.0
- [x] Credits name every CC BY asset in the game (six more Sketchfab models, game-icons.net button icons, Kokoro radio voices) — 0.9.0
- [x] No text under 13 px (hangar lists, perk cards, stats, gauges, sector tabs, version) and the hangar look buttons are 44 px tall — 0.9.0
