# Storm Talon Backlog

Target device (Jacob, Dec 20, 2026): **PC first.** Build, tune and sign off on the RTX laptop in a desktop browser (1920x1080, mouse and keyboard, controller where the game has one, 60 fps cap). The iPad mini is no longer the target or the release gate: keep touch play working where it exists, but never trade PC quality for it. Only Scrap Dome stays iPad mini first.

Stage: Beta   Current version: 0.21.2
Goal: version 1.0 (Jacob, Dec 11, 2026: "I want the games to be finished, and at version 1.0").

## P1 (Before 1.0)
- [x] Jacob runs #bench on the iPad mini — passed with the iPad sign-off (Jacob, Dec 12: "The ipad testing is all good"); no numbers card sent
- [ ] Jacob's device sign-off: iPad mini passed (Jacob, Dec 12: "The ipad testing is all good"); the iPhone play from the Home Screen is not confirmed yet — Dec 11, release gate
- [ ] Offline check: play a mission with the network off after saving it in the Showcase's Offline Mode, then reload and confirm the pilot is kept — Dec 11, release gate

## P2 (Jacob Asked)
- [x] "Mission 2: giant tank drives over water and land. Use enemies on the right terrain" (Dec 20): giants picked from the ground they sit on, land halts before a giant reaches the wrong ground, Heavy Gunship on mixed coast (0.21.2). Not yet checked on Jacob's device
- [x] "Make Storm Talon landscape mode so it's full screen on the browser" (Dec 20): computers play across the whole window, Screen Wide/Column and Full Screen in Settings (0.21.0). Not yet checked on Jacob's computer
- [x] "Confirm that all games have controller support and are fully mapped" (Dec 20): RT fires, Obliterate on Y, B resumes from Pause, pad moves Settings sliders, right stick turns the Hangar ship, How To Fly list in Settings, boon-pick and menu-press fixes (0.20.5). Not yet checked with a real controller
- [ ] Controller: the Call Sign box can't be typed on a pad (Start Flying with the default name works); an on-screen letter picker would close it
- [x] iPad mini Device Bench: ~490 MB of graphics memory in every mission, budget 250 MB (Jacob, Dec 15): screen buffer, draw size, tablet pictures and shadow map trimmed (0.20.1). Needs Jacob's check on the real iPad
- [x] Realistic ground buildings (Jacob, Dec 14: "buildings only"): every town and ground structure replaced with real-world models per land, intact/damaged/ruined (0.20.0). Not yet checked on a real device
- [x] "couldn't you make them better in blender" / "Yes, do all 7" (Dec 13): the 8 enemy jets in play remade in Blender: missiles, markings, baked shading (0.18.0)
- [x] "I can't slide this on PC to see the rest of the ships" (Dec 13): mouse drag and wheel on the hangar strips (0.18.0)
- [x] Void Ace warship hulls (Requiem, Ash drone warship, pirate carrier) as Storm Talon boss ships: The Sky Fleet, three new sectors (Open Ocean, Capital City, The Black Site) of five missions plus a warship boss each (0.19.0). Jacob's playtest Dec 13: the boss fight was "very good and balanced while still long and challenging". Not yet checked on a real device
- [x] "unlock everything so I can test it all ... max graphics" (Dec 13): ?unlock local test switch
- [x] "hornet is backwards, mantis jet floating" (Dec 13): fixed (0.12.0)
- [x] "add a short tutorial sequence at the start ... bomb" (Dec 13): First Light Nova Storm tutorial (0.12.0)
- [x] "I want a preview on the trail on the model" (Dec 13): hangar trail preview (0.12.0)
- [x] "I forgot all about secondary weapons ... make enemies hard? or more to hit?" / "the boss needs to have way more hp" / "target 2 enemies at once" (Dec 13): kit-scaled enemies and bosses, twin lock-on (0.12.0)
- [x] "give some enemies shields", "change rampage to Obliterate", "Change Bomb to Nova Storm" (Dec 13) (0.12.0)
- [x] "Super Giant Tanks and Boats, An epic fortress crawl, Beams and Warships" (Dec 13): capital warship Leviathan, Iron Crown fortress crawl, Titans and Behemoths as mid-bosses, beam cannons (0.12.0)
- [x] 0.13.0 playtest list (Dec 13): metal boss music, Nova Storm charge, energy secondaries, Phase Roll, busier and longer boss fights, Leviathan main guns, Black Talon health, crew radio, no white hit flash, new buttons, health bars, desert and Frostline targets, start terrain, spawn memory
- [x] "just rework them" (Dec 13, main guns): arcs and ricochets (0.14.0)
- [x] (0.15.0, Styles) "instead of picking paints and finishes separately you make a bunch of randomized ones, make a lot. mix textures and colours like you did in crumple zone" (Dec 13)
- [x] (0.16.0) Survival high score table (Dec 13): labelled rival pilots, an ace retakes first after you hold it a while
- [x] (0.17.0) "battle trains, giant boats, ground fortresses with turrets and mechs and little tiny soldiers" (Dec 13)
- [x] (0.19.2) "rework all voices to be better" (Dec 13): all 94 lines re-recorded with Chatterbox, best of three takes
- [x] (0.16.1) "the framerate was dropping for a while then picked up" / "small performance stutters on my phone during combat": the ship kit was two thirds of the draw calls; welded
- [x] (0.19.2) Hive voice line in Jacob's own words ("They think they can beat you, show them what they are up against"): on screen at the start of Gauntlet (0.19.1); the spoken take comes with the Chatterbox re-record (Jacob OK'd the install Dec 13)
- [x] (0.17.0) Void Ace warship polish still to bring over: hull breaking in two, wreckage plates
- [x] (0.17.1) Nova Storm style per ship (offered, not asked yet)
- [x] "Could we use real world terrain as the texture and build buildings over it?" (Dec 13): Dust Devils flies the real Red Rock strip (USGS heights, OpenStreetMap streets and houses, baked map, renamed) (0.10.0)
- [x] "it needs to be alot sharper, and buildings and structures and vehicles need to align to the terrain design" (Dec 13): 8 px a unit ground in pieces; buildings on their lots, vehicles on the streets, structures squared to streets (0.10.0)
- [x] "only a few slight twitches in the start" (Dec 13): scenery and explosions drawn once behind the loading screen (0.10.0)
- [x] "rocks and things are floating around, some buildings are clipping" (Dec 13): rocks and trees settled into real slopes, lots spaced for kit-sized blocks, no lots on slopes (0.10.0)
- [x] "ok what about the rest of the levels" / "Yes, all 14" (Dec 13): all 15 missions fly real, renamed land (0.11.0)
- [ ] Real land polish: Aurora's strip covers about 70% of the mission (Tromsø island is short), then the usual snow land takes over
- [x] "It's sluggish on the pc" (Dec 13): every tree, building, ruin and rubble slot (72 per building type and state) was drawn every frame, empty or off screen, about 2.8 million triangles; now only copies in use and near the view are drawn (Intel laptop graphics: ~45 ms to ~29 ms a frame). Slow computers also lower the resolution on the title screen. The ground shader is the next biggest cost (~11 ms) if it is still slow (0.9.10)
- [x] Serious story and radio, researched (0.9.8)
- [x] More buildings to destroy, with damaged and ruined states (0.9.8)
- [x] Terrain and environment pass: towns, arctic pines (0.9.8; more to come: shorelines, cliffs, farmland)
- [x] Real sounds, no "ting" (0.9.8)
- [x] Hangar picker jump; menus and text overhaul (0.9.8)

## P3 (Polish And Ideas)
- [x] (Passed, Jacob Dec 12) Jacob's iPad mini 6 check of 0.9.4 sideways: title, hangar and a mission in the Wide Stage column (cloud tests ran in Chrome with the iPad mini 6 size, 2x and touch; no WebKit or CPU throttle, the shared test machine was overloaded) — Dec 12
- [x] (0.16.1) The radio message box covers the Bomb button for a few seconds in short, wide computer windows (seen at 844x390 on 0.9.8 too; phones held sideways get the turn card) — Dec 13, QA
- [x] (0.16.1) HUD button labels (Overdrive %, Rampage/Roll/Bomb labels 9–11 px), the BOSS tag (11 px) and a few 12 px labels are under the 13 px floor — Dec 13, QA
- [x] App Store kit (Jacob: "Yes, set it up"), 0.9.9: Capacitor project in app/ (com.jakeysnakeystudios.stormtalon, iPhone upright, iPad any way), Codemagic workflow, new Talon icon and splash, privacy page, listing and screenshots in app/store. Developer tools, studio links and three-finger notes are left out of the app.
- [ ] App Store, Jacob's part (needs his Apple account, money and sign-in): Apple Developer membership; create the app in App Store Connect (bundle ID above, SKU stormtalon) and put its Apple ID number in codemagic.yaml; add the App Store Connect API key in Codemagic (same as Wreck Rally); pick the price; run the workflow, test from TestFlight on his iPhone and iPad, then submit

## Done
- [x] Real fire explosion flipbook (Blender fluid bake from the game camera) and recorded sub-bass hit — Jacob, Dec 13 — 0.9.9
- [x] Shared planes: enemy jets and engine flames drawn in batches (24 jets: 198 → 26 draw calls) — Jacob, Dec 13 — 0.9.9
- [x] Quiet difficulty helper (hidden, off on Hard and score modes) — Jacob, Dec 13 — 0.9.9
- [x] Ops, menus and HUD follow the computer column's width, not the window's — Dec 13 — 0.9.9
- [x] Old test pages and their unused art retired — Dec 13 — 0.9.9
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
