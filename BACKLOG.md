# Storm Talon Backlog

Stage: Beta   Current version: 0.9.2
Goal: version 1.0 (Jacob, Dec 11, 2026: "I want the games to be finished, and at version 1.0").

## P1 (Before 1.0)
- [ ] Jacob's device sign-off: a 30-minute play on the iPad mini and an iPhone from the Home Screen (heat, memory, frame drops, anything that looks off) — Dec 11, release gate
- [ ] Offline check: play a mission with the network off after saving it in the Showcase's Offline Mode, then reload and confirm the pilot is kept — Dec 11, release gate

## P2 (Jacob Asked)
- (nothing open)

## P3 (Polish And Ideas)
- [ ] Gameplay draw calls are about 230–250 on the iPad mini (the studio aims for about 150): merge or instance repeated ground props — found Dec 12 during the Meshy perf check
- [ ] Meshy tank keeps its own desert paint in every biome; a snow and green variant would sit better in the arctic and coast — Dec 12
- [ ] Old test pages (play.html, play3d.html, water.html, picks.html) still ship with the game; retire them once Jacob is done with them — tidy
- [ ] If Storm Talon goes to the App Store like Wreck Rally: Capacitor project, bundle ID, developer tools left out of the build, listing and screenshots — ask Jacob

## Done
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
