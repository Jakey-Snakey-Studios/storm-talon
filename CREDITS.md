# Storm Talon Credits

Original top-down air combat shooter. Gameplay inspired by classic 90s vertical shooters (cash between missions, a weapon shop, shields instead of lives), with progression ideas from modern games (pilot levels and perks, jet upgrade tracks, combos, an overdrive meter, mission stars). All names, missions and bosses are original.

## Models And Textures
- Jets, enemy ships and turrets: Quaternius (quaternius.com) Ultimate Spaceships and Turret Pack, CC0 public domain (shared with Nova Lanes).
- Boats and the battleship: Kenney (kenney.nl) Watercraft Kit, CC0.
- Explosion and smoke sprites: Kenney Explosion Pack and Smoke Particles, CC0.
- Terrain, trees, rocks, vehicles, buildings, fortress and water are generated in code, except the Red Rock strip below.
- Real land for every mission (real/): heights from USGS 3DEP (public domain) and other national elevation models (including Kartverket, Norway) via AWS Terrain Tiles (Mapzen terrarium format); streets, buildings, water and parks © OpenStreetMap contributors, available under the Open Database License (openstreetmap.org/copyright). Baked by src/tools/real_bake.py (places in src/tools/real_places.json); every place is renamed in the game.

## Music
- Tanner Helland (github.com/tannerhelland/free-music), CC BY 4.0: Assault on Mist Castle, Retribution, Destiny.
- Boss music (0.12.1), from Pixabay Music under the Pixabay Content License (the studio's Wreck Rally set, level-matched to about -16 LUFS):
  - Thrash Metal by alex-morgan — https://pixabay.com/music/metal-thrash-metal-591343/
  - Action Heavy Metal (Burning Up) by Strawberry_Candy — https://pixabay.com/music/metal-action-heavy-metal-burning-up-640297/
  - Sport Intense Metal (Fast And Strong) by Strawberry_Candy — https://pixabay.com/music/metal-sport-intense-metal-fast-and-strong-622134/
  - Battle by JonasBlakewood — https://pixabay.com/music/metal-battle-battle-music-595522/
- Kevin MacLeod (incompetech.com), CC BY 4.0: Shiny Tech.

## Sound Effects
From the Sonniss GDC game audio bundles (royalty-free, commercial use), trimmed and loudness-matched (shared with Nova Lanes).

## Code And Fonts
three.js and its post-processing and EXR loader add-ons (MIT, lib/THREE-LICENSE.txt). Audiowide and Rajdhani (SIL Open Font License 1.1, via Fontsource).

## Textures And Lighting
Ground, road, roof, concrete, metal and rust surfaces: ambientCG (CC0) — Grass004, Grass005, Ground031, Ground037, Ground111, Gravel043, Road007, RoofingTiles014A, CorrugatedSteel005, Concrete034, MetalPlates006, Rust009 (colour and normal maps, resized).
Sky lighting (HDRI): sunset and sky from @pmndrs/assets (CC0).

## Aircraft, Vehicles And World
Fighter jets (F-16, F/A-18, F-15, F-22, F-14, F-4, A-10, T-38, MiG-15, MiG-29, Su-27, Typhoon): low-poly aircraft models by Zuujis (CC0), cleaned up in Blender (bevels, weighted normals, F-16 control surfaces split onto hinges: src/tools/export_jets.py) and painted in the game's shader. Hangar list icons are Blender Cycles renders of the same models.
Trees and rocks: Quaternius Stylized Nature MegaKit (CC0), via the Touhid-HZ/shooter-asset-library collection on GitHub, thinned for mobile (src/tools/thin_trees.py).
Tanks, trucks, boats, base buildings and gun pits: the game's existing CC0 models (Quaternius, KayKit), repainted in military tones.

## Boats (water test) - Sketchfab, CC Attribution 4.0
- Patrol Boat PBR MK2 by Savy (@SavyTheCreator) - https://sketchfab.com/3d-models/dbd87172b2934063aa93ffd0c6f85750
- Type 22 Missile Boat by dannzjs - https://sketchfab.com/3d-models/623de3c8e01c411d8764a779d12f1622
- 1:1 Low Poly US Navy DDG-51 USS Arleigh Burke by Yi Tsung Lee (@WTigerTw) - https://sketchfab.com/3d-models/17be09c31c6047e4a5969b68c29eba03
- Lowpoly USS Hurricane (PC-3) by SIpriv (@S1Priv) - https://sketchfab.com/3d-models/9582af31655d43ddbb0d3d2af9a037eb
- Cargo Ship by hungry_drifter - https://sketchfab.com/3d-models/b7c97df584824ca682d26daabf401f87
- Fishing Ship Game-Ready Asset by Dominik Bialy (@crazyyuan) - https://sketchfab.com/3d-models/f791868a8b5f4996a49a3c8cd99336f6
Models were reduced to about 20,000 triangles and 512px textures for phones and tablets.

## Ships And Armour - Sketchfab, CC Attribution 4.0
- Player ship: Death Row Spaceship by BlackniboGamestudio (@blacknibogamestudio) - https://sketchfab.com/3d-models/712057c4562d413594beb723f6ec6dd6 (re-skinned)
- MAX Delta DL Spaceship by miru302 - https://sketchfab.com/3d-models/364b8b1821164c9c83c9102c235dc331
- The Sonic Wing, Silver Wing, Vtol Glider, Helicopter Space Ship, Escursion Air Support Platform by VertaScan - https://sketchfab.com/VertaScan
- Northstar Fighter Ship by bcfbox - https://sketchfab.com/3d-models/a45170bb77fc4c568b7d94050ecbf54c
- Heavy VTOL Gunship by kirikom9000 - https://sketchfab.com/3d-models/86d336e0fa6f40329de8cda4a71d8a17
- Mammoth Tank Mk II by GoobNoob - https://sketchfab.com/3d-models/cfee8882ce274e6c88f729e4ef9ec25f (re-skinned)
- Stealth Tank by artmanbox - https://sketchfab.com/3d-models/b7fbbcf93a2e4631b89de82f1ae63ef6
Models were reduced to 25,000 triangles or fewer with 512px textures for phones and tablets.

## Gun Upgrades (2D)
Gun, turret and rocket pod models: Quaternius (quaternius.com), CC0 public domain (Sci-Fi Modular Gun Pack and Cyberpunk Game Kit turrets), used for the gun upgrade looks.

## Added For 0.9.0
- Stealth Tank by artmanbox and Mammoth Tank Mk II by GoobNoob (Sketchfab, CC BY 4.0) are the heavy ground units; both listed above and now also in the in-game Credits.
- Button icons: game-icons.net by Lorc, Delapouite, Felbrigg, John Colburn, Skoll and Guard13007, CC BY 3.0 (https://game-icons.net), via the studio Control Kit (src/jss_ctl.js).
- Radio voices (0.9.5): performed with Chatterbox TTS by Resemble AI (MIT), voice-matched to Kokoro (Apache 2.0) voices af_nicole, am_adam and am_eric; light radio filter for Earth, a soft low double and room for the Hive (voice/). Chatterbox adds Resemble's inaudible Perth watermark.
- Gunfire and impacts (0.9.5, Sonniss GDC bundles): Rescopic Sound Sci-Fi Energy Weapons (Shot Pulse YR 05, Flyby Plasma J 01), BluezoneCorp Sci Fi Weapon (gun shot 008, cannon shot 002), Pole Position Indoor Gun Acoustics 2 (AK5 Large Hall tail), Pole Position Metal Hit Sweeteners (Iron Thick), 344 Audio Bass Drops & Downers Vol. 1 (Fast 16), BluezoneCorp Modern Cinematic Impact (boom 003).

## Meshy Models (Dec 12, 2026)
- Tank, bunker, fuel tower, SAM launcher and patrol boat (`models/meshy/`) were generated for Jakey Snakey Studios with Meshy (Premium plan, studio-owned output).

- Heavy Evil Mech Concept II by 3DWorkbench (Sketchfab, CC BY 4.0): https://sketchfab.com/3d-models/8299454098ed416db02db2bbca148da0 — decimated to 15k triangles, 512 px WebP textures (models/st/evil_mech.glb).
- Pickup and SUV (models/st/car_pickup.glb, car_suv.glb): Jakey Snakey Studios street kit, made with Meshy under Jacob's licence.

## Added For 0.9.8
- Building impact, collapse and debris (Sonniss GDC bundles): BluezoneCorp Stone Impact (thud), BluezoneCorp Alien Tripod rock-collapse rumble (collapse), Mechanical Wave Torturing Metal (debris).
- Switch sounds (Sonniss GDC bundles): BluezoneCorp Industrial Lever Switch (small 003 for credits, 014 for purchases and loot), BluezoneCorp Retrofuturistic Computer (button 013 for "can't do that").
- Explosion sub-bass (0.9.9, Sonniss GDC bundles): 344 Audio Bass Drops & Downers Vol. 2 (Fast 12). The explosion fire and smoke flipbook was made for the game in Blender (fluid simulation).
- Town buildings: Kenney City Kit (Industrial), CC0, drawn as instanced intact, burnt and ruined states.
- Radio voices re-performed for the new script with Chatterbox TTS by Resemble AI (MIT), same voice references as 0.9.5.

Battle train and soldier models: Quaternius, Public Transport and Ultimate Animated Character packs (CC0). Rail track texture: ambientCG Rails001 (CC0, resized).

## City Models (added Dec 14, 2026; staged in assets/city-real, not yet placed in the game)
From Sketchfab, licensed CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: textures resized to 512 px and converted to WebP with glTF-Transform.
- nightsky.glb: "Low Poly Night City Building Skyline" by 99.Miles, https://sketchfab.com/3d-models/low-poly-night-city-building-skyline-b0035b8713b048bb8ddf311ee67c28c8
- Radio voices re-recorded (0.19.2) with Chatterbox TTS by Resemble AI (MIT), voice-matched to Kokoro (Apache 2.0) voices am_michael (General Halloran), am_eric (Overwatch) and af_nicole (the Hive); takes checked with faster-whisper (MIT).
