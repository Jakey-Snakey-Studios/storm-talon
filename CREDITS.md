# Storm Talon Credits

Original top-down air combat shooter. Gameplay inspired by classic 90s vertical shooters (cash between missions, a weapon shop, shields instead of lives), with progression ideas from modern games (pilot levels and perks, jet upgrade tracks, combos, an overdrive meter, mission stars). All names, missions and bosses are original.

## Models And Textures
- Jets, enemy ships and turrets: Quaternius (quaternius.com) Ultimate Spaceships and Turret Pack, CC0 public domain (shared with Nova Lanes).
- Boats and the battleship: Kenney (kenney.nl) Watercraft Kit, CC0.
- Explosion and smoke sprites: Kenney Explosion Pack and Smoke Particles, CC0.
- Terrain, trees, rocks, vehicles, buildings, fortress and water are generated in code.

## Music
- Tanner Helland (github.com/tannerhelland/free-music), CC BY 4.0: Assault on Mist Castle, Retribution, Destiny.
- Kevin MacLeod (incompetech.com), CC BY 4.0: Shiny Tech.

## Sound Effects
From the Sonniss GDC game audio bundles (royalty-free, commercial use), trimmed and loudness-matched (shared with Nova Lanes).

## Code And Fonts
three.js and its post-processing and EXR loader add-ons (MIT, lib/THREE-LICENSE.txt). Audiowide and Rajdhani (SIL Open Font License 1.1, via Fontsource).

## Textures And Lighting
Ground, road, roof, concrete, metal and rust surfaces: ambientCG (CC0) — Grass004, Grass005, Ground031, Ground037, Ground111, Gravel043, Road007, RoofingTiles014A, CorrugatedSteel005, Concrete034, MetalPlates006, Rust009 (colour and normal maps, resized).
Sky lighting (HDRI): sunset and sky from @pmndrs/assets (CC0).

## Aircraft, Vehicles And Trees
Fighter jets (F-16, F/A-18, F-15, F-22, T-38, MiG-15, MiG-29, F-4, A-10, Typhoon, Su-27): low-poly aircraft models by Zuujis (CC0), repainted and pre-rendered in Blender Cycles into top-down sprite sheets with bank frames (src/tools/render_jets.py).
Tanks, trucks and boats: the game's existing CC0 models, pre-rendered in Blender with camo variants per region (src/tools/render_props.py). Trees: leaf-cluster canopies built and rendered in Blender (src/tools/render_trees.py).
