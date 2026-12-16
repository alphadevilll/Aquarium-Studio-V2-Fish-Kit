AQUARIUM STUDIO V2 — FISH KIT EDITION
====================================

This is a separate experimental copy. The original Aquarium Studio project is not modified.

WHAT CHANGED IN THIS BUILD
--------------------------
- Corrected Fish Kit placement: Fish Kit's geometry/speed use metres, while Aquarium Studio's scene and simulation positions use centimetres. Fish positions now remain in scene centimetres; only FishActor's drive speed is converted to metres/second.
- Fish Kit actors are created asynchronously after their species assets are loaded.
- Fish Kit species imported from a folder are registered in the Store catalogue but are loaded lazily, only when first stocked. This avoids decoding/uploading hundreds of GLBs at startup.
- Fish Kit's extra transparent-fin render pass is disabled by default to reduce draw calls.
- Fish Kit LOD switches to low detail below 30 FPS and returns to automatic LOD above 44 FPS.
- Enhanced pectoral-fin motion is limited to schools of 24 or fewer Fish Kit fish; enable it in Fish settings if desired.
- Added the Objects Kit: 26 GLB assets, categorised as rocks, wood, plants and props, are in Store.
- Added manual import controls in Files > Models & asset packs for a Fish Kit fish/ folder and ordinary GLB models.
- Ordinary GLB imports allow the user to choose Fish, Plants/Corals or Rocks/Wood/Props. Companion *_lo.glb and *_head/_cover/_blind textures are not listed as separate models.

ADD THE REST OF THE FISH KIT SPECIES
------------------------------------
1. Download/extract the complete Fish Kit archive on your PC.
2. Start Aquarium Studio V2 with Start Aquarium.bat.
3. Open Files > Models & asset packs.
4. Click the Fish Kit fish/ folder picker and select the `fish` directory from the Fish Kit download (the directory containing files such as abeny.glb, abeny_lo.glb, abeny_head.webp and abeny_cover.webp).
5. The available species appear in the Fish Store. Models are loaded only when you add a species to the tank.

ADD OTHER GLB MODELS
--------------------
Use Files > Models & asset packs > Import ordinary GLB models. Select the category before choosing one or more .glb files. These browser imports remain available for the current session. For permanent server-based models, put files in the appropriate models/fish, models/plants or models/props folder and restart the server.

OBJECT KIT
----------
Bundled models are under kit-objects/objects/. The Object Kit is CC0 1.0; see kit-objects/LICENSE.txt. Fish Kit is CC0 1.0; see LICENSE-FISH-KIT.txt. Three.js is separately licensed under MIT.

RUN
---
Double-click Start Aquarium.bat, then open the localhost URL printed by the server. Use HTTP; do not open index.html directly.

VALIDATION
----------
All modified JavaScript files pass Node syntax checks. The aquarium simulation regression script runs through its reported tank scenarios, but did not finish within the available test timeout. A full real-browser WebGL test could not be completed in this environment, so please test rendering/FPS on your PC and report any browser-console errors.


Fish Animation & Behaviour Overhaul: see CHANGELOG-FISH-ANIMATION.md for the current animation smoothing, orientation, trail suppression, tint and tiny-school defaults.
