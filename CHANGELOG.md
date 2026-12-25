# Storm Talon Changelog

Versions follow the studio's numbering: 0.9 is the beta, and 1.0 is the finished game after Jacob's device check. The old "v1.3" on the title screen was a placeholder.

## 0.22.0 — 2026-12-25 · Shared Studio Look (live)
Jacob, 25 Dec: "all live."
Jacob: "I want all of our games to share the same design specs, like an engine."
- Contact shadows, worn paint and grime, sharpening and smoother edges on computers, from the shared look engine. Not on Low, phones or tablets.
- The film grain now moves. It had been frozen on the screen like dirt.
- Its own glow, tone curve, colour grade and grain are unchanged. Includes everything in 0.21.6.

## 0.21.6 — 2026-12-24 · Speed Pass And Smoother Controller (live)
Jacob, 24 Dec: "yes" to the beta going live.
- Faster on computers: the sun shadow is drawn every other frame, and Auto graphics render at 1.25x sharpness (High still allows 2x).
- Controller: round dead zone with no jump at its edge, reads the controller in use, and rumbles on hits.

## Controller Feel — 2026-12-24 (test page only, /beta/)
Jacob, 24 Dec: "Remap the controls and optimise. Trigger shoot, bumpers do whatever." The right trigger already shoots here, so this is feel only.
- Flying uses a round dead zone with no jump at its edge. The game reads the controller in use, not the first one listed. The controller rumbles on hits.

## 0.21.5 — 2026-12-21 · Pointer Rule
Jacob: "When you hide the cursor, don't hide it on the menu, hide it once gameplay starts and the controls are identified."
- Pointer stays visible on menus; hides only in play once a controller or light gun is used (Jacob, 21 Dec). Public build; the shared studio block jss-cursor2.js replaces jss-cursor.js. The beta page's 0.21.3 Speed Pass is not included.

## 0.21.4 — 2026-12-21 · Pointer Rule (test page only, /beta/)
Jacob: "When you hide the cursor, don't hide it on the menu, hide it once gameplay starts and the controls are identified."
- Pointer stays visible on menus; hides only in play once a controller or light gun is used (Jacob, 21 Dec). Carried on the beta page (on top of its 0.21.3 Speed Pass) with the shared studio block jss-cursor2.js; the live game is unchanged.
## 0.21.3 (In Progress, Branch speed-pass) Speed Pass
Jacob, Dec 21: every game should run as smoothly as Steel Badge and Dead Man's Hand, 100+ fps. Storm Talon already had no frame cap.
- The sun's shadow is redrawn every other frame (Steel Badge's trick): still shadows unchanged, moving ones trail one frame. Same 2048 soft shadow.
- Computers draw at up to 1.25x sharpness on Auto (was 1.6x); High still allows 2x. A 1080p laptop at 100 to 125 % scaling looks exactly as before.
- Measured (headless Chrome on the RTX 4060, 1920x1080, the #bench autopilot, other sessions on the GPU): frame cost median 6.8 to 7.5 ms (0.21.2: 7.6 to 8.1), slowest 5 % 10.1 to 10.9 ms (0.21.2: 10.2 to 13.0). About 135 to 145 fps on average. What each part costs: bloom and grade about 1.6 ms, the sun shadow about 1.8 ms (now about half that).
- Kept: bloom and the colour grade, which are the game's look.

## 0.21.2 — 2026-12-20 · Giants On The Right Ground
Jacob: "Mission 2: giant tank appears and drives over water and land terrain effortlessly. Use enemies on the right terrain."
- **The end-of-mission giant is picked from the ground it will sit on.** The old check looked at a small patch just ahead, so on mixed coastlines (Harbour Raid, Island Hop, Ice Breakers) it sent the Behemoth tank over open water.
- **Behemoth only on solid land, Sea Titans only on open water.** Either can sit off to one side of the screen where the ground fits.
- **During the fight, the land stops under a giant before it can roll onto the wrong ground**, so the Behemoth halts at the water's edge instead of driving across the sea.
- **Where the coast is too mixed for either, the Heavy Gunship comes instead** (it flies, so it fits anywhere). Harbour Raid now ends with the gunship.
- Small enemies already kept to the right ground (tanks and trucks on land, boats on water, aircraft anywhere); every spawn rule was checked.
- (The code went out with the other session's 0.21.1 build by mistake, without these notes; 0.21.2 labels it.)

## 0.21.1 — 2026-12-20 · Hidden Pointer
Mouse pointer hides once a controller or light gun is used; moving the mouse brings it back.

## 0.21.0 — 2026-12-20 · Full Width On Computers
Jacob: "Make Storm Talon landscape mode so it's full screen on the browser."
- **The game fills the whole browser window on a computer.** Missions, the title, Operations and the Hangar use the full width instead of the portrait column in the middle; more sky shows on each side.
- **Settings, Display, Screen: Wide or Column.** Wide is the default; Column brings back the old centred column.
- **Settings, Display, Full Screen: On or Off** hides the browser's tabs and address bar (Esc leaves it).
- Fixed: the Hangar's ship stats ran off the panel at wide sizes; they now stack in one column with their bars.
- Phones and iPads are unchanged: phones play upright, iPads held sideways keep the column.

## 0.20.5 — 2026-12-20 · Controller Pass
Jacob: "Confirm that all games have controller support and are fully mapped." Storm Talon already flew on a controller; this closes the gaps.
- **RT fires.** Fire is now RT, LT or X (triggers respond to a light squeeze). Obliterate moved to Y alone, so RT no longer fires it.
- **B resumes from Pause** (and closes Settings when you opened it from Pause). It used to do nothing there.
- **Settings sliders move with a controller**: highlight Music, Effects or Touch Speed and push left or right.
- **The right stick turns your ship in the Hangar**, like dragging it.
- **Settings has a How To Fly list** with every action on controller and keyboard.
- A new pilot on a controller gets a one-time button hint early in their first mission, like the touch hint.
- Fixed: pressing Start while choosing a boon unpaused the game behind the open boon panel. Start now does nothing until you pick.
- Fixed: the A or B press that picked Resume (or Next) in a menu could also fire a roll or a Nova Storm the moment play restarted. Buttons pressed in menus no longer reach the jet.
- In the Showcase gallery's demo, the game ignores the controller, so the gallery's own pad never steers the demo.

## 0.20.4 — 2026-12-18 · iPad Screen Fit
- On the iPad played from the Home Screen, the game no longer runs past the bottom of the screen. The Home Screen fix from Dec 16 (stretch to the full screen height, made for the iPhone's black strip) now runs on phones only; on the iPad it pushed the bottom controls off the screen and made the HUD jump. Same fix as Crumple Zone 0.9.19, which Jacob confirmed on the iPad.

## 0.20.3 — 2026-12-16 · Beta
- Held sideways from the Home Screen, the Turn Your Phone Upright card was taller than the screen, so its message sat off the bottom. It now fits the screen, and the game's layers go back to the right height after turning.
- The Turn Your Phone card clears promptly after you turn the phone, and looks again once the turn settles, so it can't hang around when iOS reports the old screen size for a moment.

## 0.20.2 — 2026-12-15 · Beta
- **Faster download.** Every 3D model (jets, warships, boats, mechs, buildings, trees) now ships compressed (Draco), and PNG paint textures are WebP: the models take 14.9 MB instead of 47.5 MB. They look the same: all 198 were rendered before and after and compared, with no visible difference. Graphics memory is unchanged.

## 0.20.1 — 2026-12-15 · Beta
- **About half the graphics memory on iPads** (Device Bench, iPad mini 6: nearly 500 MB in every mission, twice the studio's 250 MB budget, already true in 0.19.2):
  - The screen no longer keeps a multisampled copy of itself. The scene is drawn through the post-effect stack, so that copy only smoothed the last full-screen step and held about 4x the screen in memory. Low quality, which draws straight to the screen, keeps it.
  - Phones and tablets draw at most about 1.8 million pixels, even on High (an iPad mini on High drew 3.4 million). Every screen-size effect buffer shrinks with it.
  - Tablets load pictures at 512 px like phones (they were 1024 px; effect sheets keep 1024). The shadow map on phones and tablets is 1024 px on High too.

## 0.20.0 — 2026-12-14 · Beta
- **Realistic buildings** (Jacob, Dec 14: buildings only; tanks, mechs, turrets and soldiers unchanged): the stylised kit buildings are gone. Every town and ground target is now a real-world model, matched to its land:
  - **Coast and city**: Chicago brick blocks, an old apartment block and a London house.
  - **Desert**: mudbrick, adobe and concrete houses.
  - **Arctic**: an old Russian house, a log cabin, a porch house and a worn shed.
  - **Industrial and military sites**: hangar, warehouse, old factory, utility block, fuel farm and oil tanks, shipping container stacks, satellite dish, substation, smoke stacks, silo, water tower, wind turbine, solar array, control tower, helipad and a concrete bunker. The Fortress and Iron Crown bosses are built from the same pieces.
- Towns still show intact, burnt and ruined looks. Bases and depots now show damage at half health (darkened, tilted, smoking) before they fall and burn.
- Same speed and less graphics memory than 0.19.2 on phone and iPad (headless test on all three lands): each model is one small texture, cut smaller on phones and tablets.

## 0.19.2 — 2026-12-14 · Beta
- **All radio voices re-recorded** (Jacob: "rework all voices to be better"): all 94 lines performed again with Chatterbox. Up to three takes a line; Whisper listens to each take and the clearest, tightest one is kept. General Halloran now has a deeper, steadier voice (new reference voice); Overwatch is crisper; the Hive keeps its cold, slow delivery with the soft low double.
- **The Hive speaks Jacob's Gauntlet line**: "They think they can beat you. Show them what they are up against."

## 0.19.1 — 2026-12-14 · Beta
- **New Hive line for Gauntlet** (Jacob: "They think they can beat you, show them what they are up against"): Gauntlet now opens with one of two Hive lines picked at random. The line shows on the radio now; its recorded voice comes with the radio re-record.

## 0.19.0 — 2026-12-14 · Beta
- **The Sky Fleet: three new sectors, 18 new missions** (Jacob: "new stages for the 3 bosses, a new set of zones and terrains to match them", then "the same as the other zones. 5 levels of combat and a 6th boss"). Earth's secret airborne fleet, each sector on its own land and ending in a giant flying warship:
  - **Open Ocean**: deep water with scattered islands. Five missions, then **EDS Valiant**, a flying aircraft carrier that launches drones from its deck.
  - **Capital City**: asphalt, concrete and steel city blocks with a river. Five missions, then **Requiem**, the gunmetal flagship over the capital.
  - **The Black Site**: dark basalt hills and lava. Five missions, then **Project Ash**, Earth's prototype grown from Hive wrecks, glowing violet.
- The warships are the Void Ace hulls, repainted for Earth (navy grey, gunmetal, violet). They fly low under you: break the guns, then the core, and the hull breaks in two and falls. On phones and tablets their textures load at 512 px.
- New story lines for all 18 missions (text only, no recorded voice yet).
- Each new sector opens when you beat the one before it. Stars now count out of 99.

 — 2026-12-13 · Beta
- **Fills the whole iPhone screen from the Home Screen** (Jacob's screenshot): newer iOS left a black strip along the bottom that hid the bottom button. The game now stretches to the full screen height when that happens.

## 0.18.0 — 2026-12-13 · Beta
- **Enemy jets remade in Blender** (Jacob: "couldn't you make them better in blender", "Yes, do all 7"): the MiG-15, MiG-29, F-4, A-10, Typhoon, Su-27, F-14 and the F-22 hull of the Black Talon now carry missiles under the wings (drop tanks on the MiG-15; the F-22 keeps its weapons inside), national markings (red stars, US stars, RAF roundels, a dark low-visibility star on the F-22), nose cones and exhaust soot, and soft shadows baked into one small texture each. The camo paint is the same. Still light for phones: under 1,800 triangles and 300 KB each. No Meshy credits were used.
- **Hangar strips scroll on a computer** (Jacob: "I can't slide this on PC to see the rest of the ships"): drag the Ships, Weapons and Paint strips with the mouse or turn the mouse wheel over them. A drag doesn't pick a ship by accident.

## 0.17.1 — 2026-12-13 · Beta
- **Each ship's own Nova Storm**: the wave, lance and strikes take the ship's colours, and the hangar names it: Ion Storm (Talon, cyan and violet), Hive Fire (Hornet, amber and red), Verdant Surge (Mantis, green and teal), Forge Wave (Rhino, orange and yellow), Neon Rush (Viper, magenta and violet), Ghost Tide (Wraith, white and blue), Gilded Storm (Corsair, gold and crimson), Red Dawn (Juggernaut, red and orange).

## 0.17.0 — 2026-12-13 · Beta
- **Battle trains** (Jacob: "battle trains, giant boats, ground fortresses with turrets and mechs and little tiny soldiers"): a rail line is laid right across the field (running over short wet stretches on a causeway) and an armoured train of 3 to 5 cars rolls along it: a locomotive with a quad laser turret and gun cars with a twin laser turret, painted for the biome. Each car is its own target and burns where it dies. Model: Quaternius train (CC0); track: ambientCG Rails001.
- **Warships**: destroyers patrol wherever the water is wide open, a ring of shots and twin gun fans, 460 hull.
- **Fortress bases**: four heavy gun pits on the corners, container walls, a bunker keep, one or two walker mechs and a ring of soldiers.
- **Tiny soldiers**: squads of 5 to 8 run across open ground and take the odd shot at you; each is one small mesh with no shadow, so a squad costs almost nothing to draw. Model: Quaternius soldier (CC0).
- **The Leviathan breaks in two** (Void Ace polish): when it goes down the hull is cut at the break into a bow half and a stern half, which pull apart with open water between them, tip up and sink; hull plates are thrown out and float on the sea. The win now waits 8.5 s for sea giants so you can watch it.

## 0.16.1 — 2026-12-13 · Beta
- **Nova Storm no longer fires on its own** (Jacob: "nova storm needs to go off less frequently", then "leave it on a charge but don't make it auto fire"): it charges as before and waits, full, for your tap. A Nova pickup when full gives +35% Obliterate instead of firing it. (The tutorial still fires it for you if you don't press within a few seconds.)
- **Phone stutters in combat** (Jacob: "small performance stutters on my phone during combat, what's creating the heaviest load?"): measured in the Leviathan fight, the heaviest load was your own ship. Its upgrade kit was up to 158 separate little meshes, each drawn twice (picture and shadow): 318 of the frame's 484 draw calls. Every kit piece that doesn't spin or pulse is now welded into one mesh per material when the kit is built: the same fight draws 230 calls a frame, and the ship 34 pieces. Phones and iPads also use a 1024 shadow map (was 2048) unless quality is set to High.
- **Radio box** stays clear of the action buttons in short, wide windows; it is sized to the play column.
- **HUD labels** are 13 px at least (button labels, gauges, Break, objective, mission tags).

## 0.16.0 — 2026-12-13 · Beta
- **Gauntlet Rival Board** (Jacob: "a highscore table for survival mode... when the user finally gets to the top, let them stay there for a little while then put someone over them to make them play more"): the Gauntlet tab shows ten rival pilots (Rookie to Ace) with your best ranked among them, and how far it is to pass the next one. They are labelled as rival pilots, not passed off as real players. Once you hold first place for 3 more runs or 20 minutes, one of the three aces posts a new record 8 to 22% above yours, and the board tells you. The Gauntlet results screen shows your rank and how many places you climbed.

## 0.15.0 — 2026-12-13 · Beta
- **Styles** (Jacob: "instead of picking paints and finishes separately you make a bunch of randomized ones, make a lot. mix textures and colours like you did in crumple zone", "just like the ships in destiny 2"): a new first tab in Paint with 120 ready-made paint jobs, each a whole look (hull colour, shader, finish, glow, trim), from six families (Military, Racing, Neon, Luxury, Alien, Hazard), shown as a grid of swatches. Tap to preview on the ship, Equip to wear. All free. Colours are free-form, not limited to the shop's paints. The single-part tabs are still there for fine tuning.
- **Randomise** invents a brand-new style every press, in any colour, from one of the six families (it used to shuffle your owned parts). Your trail is kept.
- **Shaders work on the Hornet** (Jacob: "shaders dont work on hornet"): patterns are painted into each part's texture, and the Hornet's parts had none; plain parts now get a texture of their own colour.
- Mantis gun pods sit on the hull (from 0.14.1).

## 0.14.1 — 2026-12-13 · Beta
- **Beams hurt** (Jacob: "these beams are harmless, i am sitting still and letting them aim and fire and they do nothing"): the beam swept a fixed arc that crossed you once in a third of a second, which your shield soaked. It now tracks you while it fires and hits every 0.15 s: a ship that sits still loses its shield and most of its hull.
- **Giant boss fights faster and busier** (Jacob: "iron crown same as leviathan", "slow and boring", "not enough action"): giants slide in at 7.5 (was 6), hold at most 6 s per section (was 9), their guns fire about 25% faster, and escorts come every 1.5 to 2.5 s (was 2.6 to 4) with up to 15 in the sky.
- **The Iron Crown** gets three main battery turrets (centre of the courtyard and both flanks).
- **The fight stays on screen** (Jacob: "the fight is off screen"): every giant stops when its core reaches the upper part of the screen; the Iron Crown used to park with the crown cut off at the top edge.

## 0.14.0 — 2026-12-13 · Beta
- **Main guns reworked** (Jacob: "just rework them", "funner and more dynamic"), still firing while your finger is down:
  - Pulse Cannon: overcharged rounds arc lightning to a second enemy for triple damage.
  - Pulse Laser: about a third of hits arc to a nearby enemy.
  - Plasma Lance: every orb throws lightning to two more enemies.
  - Scatter Gun: pellets hit harder (3.2 to 4.4) and nearly half ricochet into the next enemy.

## 0.13.0 — 2026-12-13 · Beta
Jacob's live playtest of 0.12.0.
- **Nova Storm charges** (Jacob: "I never push the button ... can we make it timed or a charged and auto release ability?"): no stock to save up. One charge meter fills from kills and slowly on its own; a ship's Nova rating sets the charge rate. When full it fires itself as soon as the sky is crowded, a boss is close, your hull is low, or after 4 s. Tap to fire it the moment it's full. Nova Storm pickups add 45% charge (and fire it if it's already full). The hangar's Nova Storm shop is gone.
- **Secondaries are energy weapons** (Jacob: "the ground bomb is useless rework the secondary weapons", "more sci fi beam and energy magic stuff"):
  - **Seeker Swarm** (was Homing Missiles): more seekers, more often, in your ship's glow colour.
  - **Arc Caster** (was Cluster Rockets): lightning leaps from enemy to enemy, air and ground, 4 to 8 jumps.
  - **Ion Lance** (was Ground Bombs): a white-hot beam straight up the screen for 0.75 s that hits everything in its column.
- **Phase Roll** (Jacob: "roll is useless"): the roll now clears enemy fire around you and hits everything close with a ring of energy; cooldown 4 s.
- **Boss fights** (Jacob: "not nearly enough guns and explosions", "laviathan took a long time, but was boring", "he took 5 seconds to blow up", "Needs to take a long time and not be boring"):
  - Escort waves keep coming during every boss fight instead of an empty sky.
  - Giants slide in almost twice as fast, hold at most 9 s per section, and their guns fire faster.
  - Leviathan has two main battery turrets that fire heavy three-shell salvos (Jacob: "no main gun?"); the Titans get one.
  - The Black Talon is far tougher (wings 380 to 900, core 1300 to 3400, two engine pods and a tail gun added) and, enraged, grows a nose beam cannon. About two minutes for a maxed ship.
  - The crews of dying warships, Titans and the Iron Crown scream on the radio (Void Ace's crew calls, red subtitles).
  - Boss music is the studio's licensed metal (Jacob: "the boss music is ass use the metal songs").
- **No white flash on hits** (Jacob: "I hate the flashing white model on hit"): models no longer turn white when hit, including the battleship hull that could stay white.
- **New buttons** (Jacob: "The buttons are ugly"): round smoked-glass buttons with glowing charge rings for Obliterate, Roll and Nova Storm, and a matching pause button.
- **Hull and shield bars** on the HUD (Jacob: "I guess we need some kind of health bar"). The pink Break bar is labelled.
- **More to destroy** (Jacob: "need more destruction in the desert", "more destructive buildings in zone 3"): Badlands missions have about 80% more ground targets and armour convoys on the roads; Frostline has more bunkers, depots, radars and containers.
- **Mission start**: real-land missions start on the map, not on plain ground with a hard edge behind you (Jacob: "the stage start terrain is cut off").
- **Memory**: ground targets are placed as their strip nears the screen, not when the land is built a screen or two ahead (Jacob: "are you wasting game memory spawning outside of the viewable area").

## 0.12.0 — 2026-12-13 · Beta
Jacob's playtest with everything unlocked ("unlock everything so I can test it all"), then "Super Giant Tanks and Boats, An epic fortress crawl, Beams and Warships".
- **Giant bosses.** They're longer than the screen, slide in section by section and hold while a section on screen still has guns (at most 14 s), so you fight your way along them. Each core sits under a hex shield until its shield generators are down.
  - **Leviathan** is now a capital warship: the destroyer model about three screens long. Bow guns, a forward beam cannon, two shield generators, side guns, twin rear beam cannons, then the reactor.
  - **The Iron Crown** is a fortress crawl: the land creeps forward with it through an outer wall (gate towers, shield generators), a courtyard of beam towers, then the crown of six gun modules. Every piece sits on the real ground (Jacob: "the tank thing is floating"); fuel tanks are no longer placed over water.
  - **Mid-bosses on missions 2 to 4 of every sector** (was a heavy gunship): a Sea, River or Ice Titan where there's open water ahead, otherwise the Behemoth (Frost Behemoth in the north), the Mammoth tank at 30 units long. Each has a beam cannon and shield generators.
  - **Death sequence** (after Void Ace's warships): explosions march down the hull, then a flash and rings of fire that destroy every plane on screen, and the wreck sinks or burns.
- **Beam cannons** (Jacob: "The beam weapon from void ace would do well in these boss fight"): a red warning line tracks you for 1.5 s, then a white-hot beam sweeps across you for 2 s. Move, roll through it, or shoot the cannon first. The Black Talon's wing cannons fire beams too.
- **Boss health grows with your kit** (Jacob: "the boss needs to have way more hp he went down in 4 seconds"): up to 5x for a maxed ship. A stock ship fights the same boss as before.
- **Tougher, busier skies as you upgrade** (Jacob: "make the enemies harder"): up to 2.2x plane health, 2x ground health and 1.6x the planes with a maxed kit. New pilots see no change.
- **Twin lock-on** (Jacob: "target 2 enemies at once"): Pulse Cannon, Pulse Laser and Plasma Lance at level 3+ also lock a second target in a wider window, with its own brackets. The fire splits into two streams; wing drones split too.
- **Shielded enemies** (Jacob: "give some enemies shields to add some nice graphics to the impacts"): gunships, bombers, discs, aces and heavies sometimes fly under a hex-cell bubble (about 1 in 5 on the Coastline up to 2 in 5 in the Frostline). Hits light the cells and ripple round the bubble; it bursts into shards. Nova Storm tears shields off.
- **Renamed:** Rampage is now **Obliterate**, the Mega Bomb is now **Nova Storm**.
- **Opening tutorial** (Jacob: "hide the bomb button and play for 25-30 seconds until the first message ... slows down and focuses the player on bomb"): on a pilot's first First Light, the Nova Storm button is hidden and the Hive is silent. At 27 s the sky fills, the Hive speaks ("They send numbers. Numbers are not enough."), the world nearly stops, and the button lights up with "Tap Nova Storm". It fires on the press (or by itself after 7 s), clears the screen, and is free.
- **Secondary weapons** (Jacob: "I forgot all about secondary weapons"): they already fire on their own once equipped. Every save now gets its best owned Secondary and Support equipped once.
- **Ships:** the Hornet flew backwards (its nose was the model's tail); turned round. The Mantis came with a display stand built in that lifted it off the pad and left its engine flame floating; the stand is gone and the flames sit on its tail fins.
- **Hangar:** the Trail tab streams the trail you pick off the ship's engines (Jacob: "I want a preview on the trail on the model"). The six Paint tabs shrink to fit narrow screens instead of cutting off Trail.
- Local test switch: ?unlock on this computer's own server (never the website or the app) unlocks everything at High graphics; ?tut replays the tutorial.

## 0.11.0 — 2026-12-13 · Beta
Jacob: "ok what about the rest of the levels", then "Yes, all 14".
- **Every mission over real land,** each place renamed, no military bases:
  - Coastline: First Light over the Outer Banks barrier beaches (North Carolina); Harbour Raid over Gloucester harbour and the Annisquam River (Massachusetts); Island Hop along the Florida Keys and the Long Key viaduct; Storm Front over Newport and Yaquina Bay (Oregon); Leviathan along the Monterey Bay shore, mostly open sea for the flagship.
  - Badlands: Dust Devils (Red Rock, 0.10.0); Black Gold over the Kern River oil field by Bakersfield, with its real well pads, and fuel targets on real tanks and wells; Mesa Run down the Colorado River below Glen Canyon Dam; Sandstorm along the Algodones Dunes; Black Talon over Trona and the Searles salt lake.
  - Frostline: White Out over Nome's shore (Alaska); Ice Breakers over the Kirkenes fjord (Norway); Glacier Gate up the Lowe River valley from Valdez (Alaska); Aurora over Tromsø; The Iron Crown over Narvik and its fjord bridge.
- **New ground looks** for the real land: green coast with beaches and surf, snow with dark rock on steep slopes, tan scrub plains with salt flats, and sand dunes, beside Red Rock's red sandstone.
- **Bridges and causeways** cross the water as roads (they used to vanish under the sea).
- **Sea from the map's coastlines,** so harbours, bays and fjords are where they really are.

## 0.10.0 — 2026-12-13 · Beta
Jacob: "Could we use real world terrain as the texture and build buildings over it? It runs great on my phone, only a few slight twitches in the start", then "it needs to be alot sharper, and buildings and structures and vehicles need to align to the terrain design".
- **Real land, first mission:** Dust Devils (Badlands) now flies a 9 km strip of a real Utah canyon, river and desert town, renamed Red Rock. Heights come from USGS elevation, and streets, houses, water and parks from OpenStreetMap, baked into a painted map (no satellite photos, so no blur or baked-in shadows). After the strip the usual made-up badlands take over.
- **Sharp ground:** the painted map is 8 pixels a game unit on computers and 5 on phones, in 40-unit pieces; only the pieces near the screen sit on the graphics chip.
- **Everything lines up with the map:** each town building stands on its own painted lot, turned the way the real house stands; tanks, trucks and convoys drive the real streets and follow their bends; guns, radars and bases stand clear of streets and houses, squared to the nearest street; trees grow where the map has parks, yards and river banks; rocks sit on real slopes, settled into the ground (no more floating).
- **Fixed: scenery vanishing:** since 0.9.10 trees, rocks and buildings stopped drawing partway into every mission (their batched copies were left at the start of the map). Part of the 0.9.10 speed-up was really this bug; with it fixed, a busy Badlands frame on this studio PC is about 24 ms.
- **Smoother start:** town blocks, ruins, rubble, trees, rocks and explosions are drawn once behind the loading screen, so their first appearance in a fight no longer hitches.

## 0.9.10 — 2026-12-13 · Beta
Jacob: "It's sluggish on the pc."
- **Scenery drawn only where it's needed:** since the 0.9.8 town, every tree, rock, building, ruin and rubble slot was drawn every frame, even empty slots and ones far off screen: about 2.8 million triangles a frame. Now only the copies in use and near the screen are drawn (about 0.7 million). On this studio PC's Intel graphics a busy Badlands frame went from about 45 ms to about 29 ms. Phones and iPads benefit too.
- **Slow computers adjust sooner:** the title screen now checks the frame rate every 2 s and lowers the resolution step by step (down to 0.8) when it runs under about 45 fps, instead of waiting until a whole slow mission was over.

## 0.9.9 — 2026-12-13 · Beta
Jacob: "Yes, set it up" (App Store, like Wreck Rally). Nothing changes on the website version.
- **App Store kit:** an iPhone and iPad app project (app/), a cloud build that needs no Mac (codemagic.yaml), a new app icon rendered from the real Talon in Blender, a privacy page (privacy.html), the store listing and screenshots (app/store). The app plays offline, buzzes with real iPhone haptics, and leaves out the Showcase chip, studio links, developer tools and the three-finger notes.

Jacob: "Do the optionals" (the Polish And Ideas items and the three proposals).
- **Real fire explosions:** every blast now starts with a smoke-and-fire fireball baked in Blender (fluid simulation, rendered from the game's own camera angle) that rolls from orange fire into dark smoke over 1.5 s, instead of soft yellow puffs. A few of the old flame bursts still fly out around it.
- **Sub-bass thump:** a recorded sub-bass hit from the Sonniss library (344 Audio, Bass Drops & Downers Vol. 2) sits under every kill explosion, louder on big ones.
- **Shared planes:** every enemy jet of one type and paint is drawn in one batch, and all engine flames in one more. In a busy test fight with 24 jets, their draw calls fell from 198 to 26, so the whole scene sits well under the iPad mini budget. Hits, wrecks and flame flicker look the same as before.
- **Quiet difficulty helper:** like Panzer Dragoon Zwei, the game watches how a run is going and, without any menu or message, eases off for a player who keeps getting hit: enemies fire up to a third less often, their shots do up to 30% less damage and new enemies are up to a quarter less tough. A mission failed twice starts a little gentler on the next try; winning it clears that. Off on Hard and in the Gauntlet and Daily.
- **Menus fit the computer column:** on a computer the Operations screen, menus and HUD now lay out for the width of the play column, not the whole window, so a short laptop window shows every mission in a compact list.
- **Tidy:** the old test pages (play.html, play3d.html, water.html, picks.html) and about 2 MB of art only they used are gone.

## 0.9.8 — 2026-12-12 · Beta
Jacob: "redo the story and text, I don't like the army lines, make it more serious and research"; "needs more buildings to destroy, use the destructible methods we talked about"; "focus on terrain and environment now"; "I keep hearing ting ting, find real sounds"; "clicking the plane selection button makes it jump, overhaul the menus and text and UI".
- **Story and radio rewritten** in the restrained voice of military air-combat radio (Ace Combat, real AWACS brevity): Gen. Halloran of Earth Defence Command gives the briefings and sector beats, Overwatch (the AWACS) calls the fight, and the Hive speaks cold and certain. Every pilot quip and capture line rewritten to match. All lines newly voiced with Chatterbox and checked word by word with Whisper.
- **Destructible towns:** blocks of two to four buildings line both sides of the road (or stand in the fields where the road is off screen). XCOM 2-style pre-made states: intact, then burnt and slumped below half health (smoke and a debris crash), then a collapse (recorded rock-collapse rumble, dust ring, small camera shake) leaving a burnt stump and rubble heaps. Drawn as instanced meshes, so a whole town costs a few draw calls. Each biome paints its buildings its own way.
- **Arctic:** pines carry snow on their branches and darker winter needles instead of summer green; the snow ground is a touch darker so trees and targets read.
- **No more "ting":** credit pickups are a recorded small lever switch, shop purchases and loot a heavy lever, the "can't do that" cue a recorded computer button, armour hits a stone thud (the pitched iron hit is gone), and the comms beep and typing ticks are removed.
- **More ground destruction, on every stage (Jacob: "more buildings, blow up easier, dynamic explosion variants, give up some details for quantity"):**
  - About twice the buildings: two or three blocks per strip of ground, rows of three to five each side of the road (or farm clusters in the fields), small sheds and outbuildings behind them, and fuel tanks. The arctic now has towns too. Buildings no longer overlap each other or the bases.
  - The sheds are the same kit scaled down and squat (detail traded for numbers), all drawn as instanced meshes, so the extra buildings cost almost nothing to draw.
  - Buildings go down in a few rounds (13 health, was 34; sheds about half that).
  - Five explosion variants: fuel tanks fireball with a pressure ring and a second burst; others blow their roof with debris thrown wide, go off in a string of charges, implode in a rolling dust wall, or gut with fire before falling in. Particle counts follow the effects budget.
  - Chain reactions: each blast damages its neighbours, so a fuel tank can take a whole block with it.
  - Buildings rarely drop crates (a town would carpet the screen) and don't count toward the Ground Targets objective. Rubble is charred dark, not pale boulders.
- **Less shaking (Jacob: "reduce the shaking"):** camera shake is under half its old sway and settles faster; gun recoil kick is about a third of what it was, so sustained fire no longer jitters the view.
- **No scroll bars (Jacob: "remove scroll"):** scroll bars are hidden everywhere, and the hangar ship panel now fits without scrolling: stats in two columns, upgrades in a 2×2 grid, the Ascend hint folded into the Rampage line, and the repeated ship-name heading removed.
- **Menus:** the hangar ship picker keeps its scroll position (no jump when you pick a ship), only nudging when the pick is cut off; locked missions are a slim row with a lock instead of tall empty cards; sector and hangar tabs start at the left when they don't fit (Coastline was cut off); Settings' Done is centred; feats are compact chips; numbers no longer use Audiowide's slashed zero; the hangar floor and walls are real metal plates with amber light and shipping containers.

## 0.9.7 — 2026-12-12 · Beta
Jacob: "review it, it needs to feel funner." Same mission, same 60 s, same autopilot, 0.9.6 against 0.9.7: kills 151 → 329; seconds with no kill 10 → 2; median time to kill a mech 8.2 → 2.2 s, a gunship 8.9 → 3.0 s, a drone 2.1 → 0.9 s.
- Base gun damage up 40% (0.6 → 0.85x). Toughness is 1x for small enemies, rising to 2.2x for the biggest, so popcorn pops and bombers and heavies stay events.
- Wider lock-on (0.15 → 0.26 rad to acquire), and the two starting guns spread slightly.
- No dead air: when fewer than four aircraft are on screen the next wave comes at once, and waves come every 2.6–3.8 s (was 3.4–5).
- Power-ups drop at most once every 6 s (a forced drop after 22 dry kills, was 10). Power-ups have a halo half the size, and medals are a spinning coin with a faint sheen instead of a glowing ball.
- Slightly more enemy rounds are real (23% at the start, was 20%), since enemies now die before they can threaten.

## 0.9.6 — 2026-12-12 · Beta
Jacob on 0.9.5: bullets seem to stop after enemies; still lines and balls for bullets; things don't die fast enough; each release less smooth, bad at the start and better the longer you play; ground vehicles have bad or no textures.
- **Guns are hitscan, like Major Invasion:** each pulse round lands the instant it's fired. What you see is a tracer in your ship's colour flicking from the barrel to whatever it hit (or the top of the screen), a muzzle flash, and sparks, chips and a clank where it hits. No glowing projectile travels up the screen any more. Rounds also shoot down enemy missiles.
- **No more balls:** every glow that used the dotted-disc sprite (hit flashes, explosion cores, enemy missile heads) now uses the soft glow, and enemy rounds are all slim needles (the round oval shapes are gone).
- **Less clutter:** the show-off near-miss bursts from every enemy are about a third as frequent and shorter.
- **Kills are faster:** enemy toughness is down from 1.5–2.6x to 1.15–1.75x, and fresh enemies take 60% damage from the first frame (was 25%, rising over a second). The spread from sustained fire is a quarter of 0.9.5's, so rounds don't wander off target.
- **Smoother start:**
  - A mission no longer places every base for its first six strips of ground at once (26 or more targets on screen at the start). Strips near the start get targets, and the rest are placed as each new strip is built, about two-thirds as dense.
  - The muzzle point light from 0.9.5 is gone (it made every lit pixel cost more on the iPad).
  - Touch devices start at three-quarter effects and earn full effects back if frames are quick. Before, they started at full and only dropped once the game noticed it was slow: "bad at the start, better later".
- **Textured ground units:** tanks are all the textured Meshy tank, trucks are the studio's textured Meshy pickups and SUVs painted in the biome's camo, and mechs are the Sketchfab Heavy Evil Mech (15k triangles, 512 px textures). The Mammoth and Stealth tanks keep their own textures instead of the triplanar re-skin.
- **On-device Benchmark:** open the game with `#bench` on the iPad or iPhone. It flies 45 s of Harbour Raid on autopilot and shows frame rate, hitches by stretch and the effects level, with Copy Results.

## 0.9.5 — 2026-12-12 · Beta
- **Smoother play (Jacob: "a bit choppy"):** every enemy type, each of its models, its hit flash and its burnt-wreck look, and the mission's boss are now built and drawn once behind the loading screen. Before, the first tank, walker or gunship of a mission built its shaders mid-fight, which froze the game for a moment on the iPad. In the test run, the multi-second stalls (software graphics) are gone; one cheap shader is left mid-mission.
- Terrain ahead is built a slice per frame instead of all at once (was a ~15 ms hitch every few seconds).
- Fewer draw calls: trees and rocks are drawn once per model for the whole track (was once per model per strip), enemy planes of one type share their paint, and burnt wrecks share one material per part. Busy test scene: about 338 to 236 draw calls.
- **The broken mech is fixed:** the walker robots were copied without their own skeletons, so each one drew frozen in a T-pose in one spot in the middle of the screen. They now stand where they are, walk while moving and idle while they aim. Their pictures are 512 px (were 2048) and their files are about a quarter of the size.
- **Gunplay like Major Invasion:** one muzzle light rides the guns in the ship's colour, the camera kicks back a little with every round and holds while you keep firing, the stream opens slightly under sustained fire (tighter with the lock-on), overcharged rounds kick harder, rounds that hit throw sparks, plating chips and smoke with a metal clank, and the lock-on bracket blinks white on each hit. New recorded sounds from the studio library: two energy-shot takes alternating with a hall tail, a heavier overcharged shot, a plasma fly-by on near misses, a sub-bass drop under big kills and a cinematic impact when a boss dies.
- **New radio voices:** Gen. Hank, Sgt. Dusty and the Hive were re-recorded with a more natural, expressive voice model (Chatterbox) instead of the old flat text-to-speech, with a lighter radio filter for Earth and a soft low double for the Hive instead of the robotic treatment.
- **Menus:** title items carry a short live line (next mission, ship and upgrades, what's in Settings) and a status strip shows the sector and stars. Settings are grouped under Sound, Controls, Gameplay, Display and Pilot, with Done pinned at the bottom. The ship name in the hangar sits on a dark plate so it doesn't fight the model.

## 0.9.4 — 2026-12-12 · Beta
- Wide Stage on computers: the 3D picture fills the whole window instead of a narrow column with black bars. The play area, menus and HUD stay in the middle column, the sides are shaded (darker during a mission), and the play field is unchanged. Short windows get a column at least 380 px wide, and the hangar uses its phone layout inside the column so its panels no longer spill past the edges.
- The STORM TALON logo scales to the column it sits in, so it is never cut off (desktop, iPhone, iPad and short windows).
- Title layout: the logo and menu sit higher, and the title ship is placed in clear sky under the menu (or beside the column on a short computer window), so it never sits behind the Credits button.
- "Earth Invasion" sits on a dark cut-corner plate with a shadow, so it reads over bright shorelines.
- iPads held sideways now play in the Wide Stage column instead of showing the turn-upright card (phones still ask to be turned upright).
- Credits list what's new in this version.

## 0.9.3 — 2026-12-12 · Beta
- Bigger explosions: every kill throws a larger fireball with darker smoke behind it, and the white flash no longer swallows the blast. Fuel tanks and depots go up in a second, larger fireball.
- Big kills (large planes, bunkers, hangars, fuel and depots) now freeze the action for a split second (hit-stop) with a deep low boom under the explosion. Off with Reduce Motion.
- Lighter on the iPad mini: still parts of tanks, trucks, buildings and enemy planes are joined into one piece each. Same test scene: about 440 to 335 draw calls on the coast, 385 to 295 in the desert, 390 to 300 in the arctic (about a quarter fewer).
- The Meshy battle tank and SAM launcher wear olive drab on the coast and winter grey in the arctic, instead of desert tan everywhere.
- The last 12 px text in the hangar (upgrade notes, paint labels, pilot XP, cards and feats) is now 13 px.

## 0.9.2 — 2026-12-12 · Beta
- New enemy models from Meshy: a heavy battle tank (its turret tracks your ship), a sandbagged concrete bunker, a fuel tower, a mobile SAM launcher at some anti-air sites, and a patrol gunboat that replaces the old tugboat.
- The new models keep their own detailed paint, load with the rest of the game, and fall back to the old models if a file can't load.
- Checked at iPad mini and phone sizes: no slowdown; draw calls and triangles stay the same, about 4 MB more graphics memory on phones.

## 0.9.1 — 2026-12-11 · Beta
- Hangar tabs (Ships, Weapons, Paint, Salvage, Pilot) now sit on a solid dark strip inside the screen edges, so none are see-through or cut off.
- The straight line that crossed the sea at the start of every mission and on the title screen is gone.
- The pilot and credits chips moved to the top left of the title, so the Showcase button no longer covers them.
- Settings: Button Side now shows Right as picked, the option text is bigger, and the Settings card is larger on the iPad.
- Lighter on the iPad mini and phones: copies of the same picture share one slot in graphics memory, and oversized pictures are scaled to the device (iPad 1024 px, phones 512 px). Scene pictures on the iPad went from about 111 MB to about 47 MB.

## 0.9.0 — 2026-12-11 · Beta
- The title screen and Credits now show the version (0.9.0 Beta).
- Credits now name everyone whose work is in the game: six more ship and tank models, the button icons and the radio voices.
- Small text is bigger and easier to read on phones: hangar lists, perk cards, stats, gauges and the sector tabs.
- The hangar's look buttons are bigger to tap.

## Before 0.9.0 (Dec 8–10, 2026)
- Storm Talon became a landscape air-strike shooter: an alien scout against Earth's air forces over land and sea, with 4 player ships, 12 gun levels, Rampage specials, the Mega Bomb, bosses, an invasion map, medals, a paint shop and voiced radio comms.
