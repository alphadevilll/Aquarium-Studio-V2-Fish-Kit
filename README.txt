
--- v5 changes ---
* Realistic procedural surroundings (Scene tab > Room): living room, study, loft, gallery, seaside terrace, tropical beach, garden, rooftop.
* Habitats > "Reef showcase (blue LEDs)": black rimless-look tank, blue actinic lighting, dense coral.
* Water look: linear fog + linear vertex colours (less washed-out), substrate skirt (no gaps), fish kept inside glass,
  name tag instead of wireframe, fish-cam hides own body.
Rendering could not be viewed while building - if something looks off, send a screenshot.

--- v6 changes ---
* Store/side panels scroll with mouse wheel, arrow keys, PgUp/PgDn, Home/End; Enter adds, Esc closes, "/" searches.
* Tank tab: "Scale decor with tank size" checkbox (untick = decor keeps its size/placement when you resize; tanks up to 40 m wide).
* Corals, rocks, plants and wood now have a procedural surface shader (polyps, strata/cracks/lichen, leaf streaks, bark grain, bump, glow).
  If your GPU rejects it the app switches it off automatically and reloads (flag stored as aq.nodetail in localStorage; delete it to retry).
* Huge biomes (Habitats tab): open ocean, coral atoll, lake, koi pond, public-aquarium wall - up to ~3000 fish.
  Fish tab > Mass schools lets you add your own groups (built-in low-poly species or any of your swimmer models).
  Technique: InstancedMesh (1 draw call per mesh part), tail wag in the vertex shader, hashed spatial grid, steering updated 1/3 of fish per frame.
* Brighter, more saturated water presets and lighting.

--- v6b: performance ---
* Camera tab > Performance mode: Auto (adapts to FPS), Ultra, High, Medium, Low, Potato. Auto drops quality within seconds if FPS < 32.
* Light rays render at half resolution into a small buffer (was a full-screen 32-step raymarch), step count follows the mode.
* Shadows are refreshed every few frames instead of every frame (off in Low/Potato and in huge tanks).
* Coral/rock/plant surface shader is cheaper and switches off with distance and on Low/Potato.
* Substrate mesh resolution scales with tank size (huge tanks used to build a >1M triangle floor).
* Fish tab: number box + add/remove-N for mass schools, per-group count box, x2 / half / delete, "Remove EVERY fish".
  Store: fish amount up to 300; more than 60 (or the checkbox) adds them as an instanced school.

=== v7 ===
- Habitats sit on a bordered stage (Scene tab: tick/untick "Bordered stage"); camera limits select (free / stage / inside tank / inside + above water).
- Animals: pick any animation in the fish panel ("Play"). Crabs/gator walk on the floor; gator swims when off the ground.
- Follow camera in fish panel: 3rd person, tail, 2nd person, front, side, above, orbit; auto-switch to random fish (+ random angle).
- H hides panels, X (or "Hide all") hides everything incl. fish menu; Esc/"Show UI" restores.
- Bubbles: size + stream painting (Water tab). Predation: big fish eat small ones in a bubble pop (Fish tab toggles).
- Custom image texture on any decor item (select it -> Custom texture).
- Vibrance slider (Water tab), softer defaults for plants; smoother fish motion, hard rock/plant collisions, smoother shadows & texture LOD.

=== v7b (fixes after real-browser testing) ===
- FIXED: shader compile error that made every plant/coral/rock/fish invisible (only shadows drew).
- FIXED: Tank tab "Shape & size" section was missing (printed "undefined").
- FIXED: habitats leaking frame/stand/room from the previous habitat.
- Huge habitats are now a walled water world: camera inside the water, fogged walls, can't leave (Scene > "Walled world"; untick for the free void view).
- Natural multi-wave water surface; no more tiled swirl pattern.
- Grain: bump shader no longer produces 2x2 pixel blocks / glitter; shadow bias fixed (moire on leaves & wood).
- Lighting defaults lowered (exposure .8, key .8, rays .6, habitats ~30% dimmer); white/fine sand darkened.

=== v7c ===
- Walled WORLDS: every normal habitat now has a "WORLD ·" version (Habitats tab): 8x bigger, clear water, mass schools, natural sand/mud banks as walls with rocks and weeds growing out of them. Camera moves freely (drag/zoom/pan, or WASD + Q/E, Shift = fast) and cannot leave. Untick "Walled world" (Scene tab) for the old free view.
- Ray grain removed (low-grain jitter + soft composite blur).
- FIXED: shrimp/crabs never moved (stuck in rest state).
- Gator: walks only on the floor; swimming uses a swim clip if the model has one, otherwise glides.

v7d
- Your Water/Fish tab values are now the defaults everywhere.
- Walled worlds: irregular banks (coves, headlands, ledges, slumps; "Wall irregularity" slider), separate Wall soil (incl. new mud, clay, slate, peat), World size buttons (tiny ×0.4 … colossal ×3.5, regenerates the habitat).
- Ecological planting in worlds: floor scenery in clumps/drifts, marginal plants at the bank foot, wall plants grow sideways out of the slope and droop with gravity, far fewer wall boulders, roots on walls.
- Giant tree trunks with buttress roots, cypress trunks/knees, mangrove trees with prop roots + breathing roots, reeds, sedge (toggle + density in Tank tab).
- New habitats (tanks and worlds): Cypress swamp, Mangrove lagoon, Flooded Amazon forest, Seagrass meadow, Mountain stream, Tidal rock pool, Muddy river with sunken trees.

v7e
- Camera in walled worlds can look up/down fully; W/S fly along the view direction (incl. vertical).
- Smoother bank ridges (no spikes / gaps); wall plants smaller and tinted to the wall soil; far fewer boulders.
- Ray default intensity 0.2; side-on glow reduced (long ray paths are attenuated).
- Fish facing is auto-detected from the swim animation (tail end moves most); manual correction still works.
- Items are kept fully inside the glass (bounding-box clamp).
- Resizing a tank spreads decor and fish over the new floor and adds more scenery/fish when it grows.
- Worlds are ~2.3x larger; sizes up to x6 ("Vast"); width/depth sliders go much further.
- Terrain features (Tank tab): winding gorge, canyon spine, mesas. Water features: waterfall (with cliff), underwater fall, whirlpool. New habitats: Gorge river, Canyon lake, Waterfall basin, Whirlpool bay.

v8 notes
- Camera: Camera tab now has follow framing (fish = 3/4, 1/2, 1/4, 1/8 of screen), Next/Previous fish (N/B), see-through plants (only blockers fade), animated-vegetation interludes, Fullscreen (F11), Screensaver (Z), camera presets in the Camera tab. Smoother orbit.
- Move mode: long-press (or M / Move button) on decor or a fish; wheel = height; click = place; Esc = cancel. Size ranges much larger (decor to x40, fish to x25, global fish size to x8; size no longer capped by tank).
- Undo/redo: Ctrl+Z / Ctrl+Y and buttons beside Hide UI. Hotkey list: press ?
- Surprise me (K) + Save this tank button. Files tab: export ALL tanks, import many, auto-rename (unless Overwrite ticked), search/rename/duplicate.
- Fish tab: prey system (spawned minnows/snails eaten by big fish with bubbles + blood cloud; normal fish are never eaten when 'only spawned prey' is on), fish collision, special fish + roster, mass-school size/colour editing.
- Not in v8: ball interaction, grazing on prop vegetation, attached shellfish, custom-prop library with thumbnails.

v8.1 additions
- Balls (basketball/football/etc. props): fish nose them around, big fish carry them in the mouth and drop them from above; balls sink and bounce.
- Moss tufts grow on some rocks; peaceful fish graze them (they regrow). Toggle in Fish tab.
- Rarely a fish spawns with a shell, barnacles or weed attached (toggle in Fish tab).
- Decor inspector: "Save as custom prop" stores base model + texture/tint in a Custom store category with thumbnail. Custom fish variants = Special fish roster.

v9 notes
- Fixes: painting z-fighting, plants sliced by the lens (near plane + proximity fade), bubble streams clamped inside tank, food toast removed + fish now react to food, huge tanks drop room/stand automatically and view snaps to the whole tank on resize / Tank tab, 'No scene' now gives a customisable plain room (wall/floor/ceiling colours, light) or an open expanse.
- Move mode is keyboard driven: long-press or M; WASD move, Q/E down/up, arrows rotate/scale, Shift fast, Alt fine, Enter/Esc done; camera snaps to the object and you can orbit while moving.
- Click any slider number to type an exact value (beyond the slider range); swim speed goes down to 0.02.
- Decor tab: plant height limits, thinning, re-scatter layouts, +plants.
- Event director (Y or automatic): hunts, ball play, circling poles, chases, small fish hiding in plants; camera cuts to the action while following.
- Only one habitat (Coral reef) kept for now. + Random fish / + Random prop buttons.

v9.1 notes
- Fixed crash (name clash with the sim's own flee flag), the glitchy triangles (spawned prey jittering at walls: now rarer, smooth steering, only when a predator exists), error log is closable (X / Esc / auto-hide, duplicates merged).
- No scene: choose Open expanse or Closed room (Scene tab); room is much larger; trim/seam colour editable.
- All 11 original habitats restored; the 10 extra world biomes removed except Mangrove.
- Tank speed slider (Fish tab) scales everything, 0 pauses.
- Every slider has min box, max box and value box: type any number beyond the range.
- Decor tab: distribution tools (type, zone, keep-clear, fill empty areas, spread, shrink/remove outside zone, coverage).
- Files tab: date/time and sorting; serve.py gained /api/saves2.
- Event button: always starts an event and cuts to it; Move mode ignores wall/clamp obstruction.

v10
- Decor stays its own size on tank resize; Decor tab has live per-type size sliders, Randomise sizes with Variance checkbox + range, options on top / decor list below, scroll no longer jumps.
- Only one biome left (world_reef); all habitats kept. Pointy prey removed; High-poly mass schools (hf:) that big fish hunt (blood cloud).
- 🎬 Event button / Y: 17 events for the current fish (feeding, predation, tag, loop, barrel roll, race, hide, ball push/carry, props, pole, startle, surface sip, conga, dance, graze).
- F drops food under the cursor; eaten food gives bubbles. Fish stay under the surface; splash + ring when they breach. 🎲 random tint. Surprise me can make huge tanks. Lamp bulb dot removed.

v11
- Jellyfish: water back-shell now draws before transparent fish (fixes see-through / colour-only-over-plants artifacts).
- Events: scripted fish are steered after the sim (it can no longer override them): surface sip reaches the surface, predation chases + eats school fish.
- Top bar: 🌿 New plants / 🪨 New decor keep the tank and re-lay vegetation / decor evenly.
- Decor tab: Paint brush (B) add/erase with radius, density, size; "Fill every gap bigger than N cm".
- Decor is kept inside the tank (position + plant height) whenever it is placed or resized.
- Delete/Backspace removes selected fish (Shift = whole species); inspector has "Remove ALL <species>".
- Undo/Redo toast says what changed; button tooltips too. One-slot toast; Food dropped shows again.

v12
- Fixed the "App is not defined" crash when pressing Event (and the freeze/grey overlay it caused).
- Predation rebuilt: big fish (>=12 cm) pick prey <=40% of their length (single fish or mass-school fish), chase, and only when it reaches the mouth the prey is sucked in and shrinks; irregular scale/blood particles (not always red). The eaten fish respawns OFFSCREEN (outside the camera view) so counts never change. Settings: Fish tab -> hunt frequency; Event button forces a hunt.
- Swim zones: tank-wide default (Fish tab) + per-species "Swim zone" in the inspector (whole tank / top / mid / bottom / rotate). Fish parked at the surface/floor get nudged back to mid-water.
- Next fish prefers another species. Sliders now have - / + buttons (Shift = x10) and no spinner arrows; Store amount slider too. Surprise me syncs wall/floor/ceiling colours into the menus. Paint brush hotkey is now J (B = previous fish again). Hotkey list rewritten.

v13 — ANDROID / PHONE MODE
- Double-click "Start Aquarium for Phone.bat" (or: python serve.py --lan). It prints  http://192.168.x.x:8000/  - open that in Chrome on your phone (same Wi-Fi; allow Python through the Windows firewall if asked).
- Mobile layout switches on automatically on touch screens/small windows. Force on/off with  ?m=1  /  ?m=0  (remembered).
- Top: scrollable row of round icon keys (Menu, Store, Feed, Photo, Fit, Follow, Next, Surprise, Event, Plants, Decor, +Fish, +Prop, Move, Fish-eye, Undo, Redo, Full, ...), then 🎮 Pad and ⋯ More.
- ☰ Menu opens a bottom sheet with a section dropdown (Tank, Water, Scene...). ⇕ makes it taller, ✕ closes. Tapping a fish/decor opens its sheet automatically; the tank is shifted up so it stays visible.
- Sliders: big − / + buttons and a value box (tap a slider's label to show its min/max boxes).
- 🎮 Pad: on-screen WASD/Q/E/arrows/Enter/Esc/Delete keys (auto-opens in Move mode). ⋯ More: every other hotkey as a button + graphics quality.
- Double-tap the water to drop food there. Two fingers zoom/pan, one finger orbits.

v14 notes
- Speed: slider number boxes no longer poll; random events and hunts now only involve the followed/selected fish, or at most 3 fish inside the camera view (none off-screen).
- Predation: ~40% of chases end with the small fish escaping into the nearest plants; otherwise it is caught and swallowed with irregular blood clouds, droplets and bubbles (Fish tab > Hunting).
- Textures: select any decor > Surface texture (12 procedural materials or your own image, pattern size, relief). Tick "Apply to all similar objects" to restyle the same model or the whole category.
- Phone layout on PC: top bar "Phone view" button (or add ?m=1). Switch back via More > Use desktop layout.
- Phone UI: bottom navigation, sub-tab chips, collapsible card groups, switches, and a search box that finds any setting in any tab.

v15 notes
- Grey-screen fix: a bad value in a fish pose or the camera (or an error inside a frame) is now repaired automatically instead of stopping the picture.
- New event set: barrel roll, hungry, prey, schooling, trail, loop (4 variants), surface sip, bottom dwelling, itchy, inspect props, play, zig-zag, sleepy, idle, under-belly, race, quick, mating.
- Fish tab > Events: run any event on demand, include/exclude each from the automatic ones, and a checkbox that lets big events (hunt, race, mating, trail, belly) finish before the camera switches fish or a new event starts.
- Fish no longer phase through each other during events; any smaller fish that drifts into a hunter's mouth is eaten.
- Speed streaks in the water and a gentle lens zoom when the followed fish dashes (toggle in the same panel).

v16 notes
- Number boxes everywhere counts exist: Fish tab stock list (type any amount, −, +, ½, ×2, ✕, plus "Set every species to N", All ½, All ×2), mass schools (−10/+10 and "Set every school to N"), Decor tab ("Amount of each decor type" with the same controls), and the Store details Amount (number box up to 3000 fish / 500 decor with 1/5/10/25/50/100/250 chips).

v17 notes
- Real sprints: event speeds are now absolute (cm/s) so fish actually cross the tank; surface sip / hungry / follow no longer circle in place.
- Fetch: for hungry, prey, trail, belly, race, mating a far partner that is off-screen is teleported beside the fish (school too); visible ones just sprint.
- Fish alternate between casual swimming and sudden fast bursts (toggle in Fish tab > Cinematic & motion).
- New low-poly schools: Sardines, Pilot fish. New event "Bait ball": big fish circles a tightened school, strikes through it, eats chunks; school bursts apart and regroups. Any school hunt now scatters and regroups the school.
- Hunted fish hide inside plants; predator circles above; cinematic zoom-out shows both, then returns to following.
- Slow motion during a swallow (checkbox), prey-coloured pieces held in the predator's mouth and floating in the blood cloud.
- New event "Playing with the ball": fish push balls, big fish carry them, crawlers (shrimp etc.) join in.
- Drive mode (U or the 🎮 button): W/S swim, A/D turn, Space/C up/down, Shift boost, Q/E roll, R barrel roll, F bubbles, B bite (eats small fish / pushes balls), swimming fast through schools scatters them. On-screen pad on touch devices.
- Event timing: seconds box beside every event (empty = random) and "automatic event every X to Y minutes".

v18: FPS pass (groundY cache, graze throttle, no panel blur by default), schools crash fix, hero-only boost,
rewritten Drive mode (W/S/A/D, Q/E, Shift, Space roll, F bite, Z angle, X distance, U exit; other keys disabled),
curved fading speed streaks, cinematic director camera (Settings > Fish tab), chunk pieces, slow-mo only for followed fish,
floor-coverage fix, anti-circling/anti-stuck watchdog, loop event uses large circles only.

v19: follow camera rewritten (rigid chase, no lag/jitter, stays inside the glass; drag = look around, wheel/pinch = zoom, orbit mode follows rigidly);
cinematic camera only for bait ball, tailing/under a bigger fish, circling a prop/plant, looping another fish; races spawn a rival off-screen that
pulls alongside, then both run to the far end; "Inspecting a prop" swims to the nearest plant/rock and circles it; one event at a time (the watchdog no
longer cuts scripts short); drive: Q = up, E = down, faster boost, no bank; speed effect = thin fin-tip vortex ribbons + soft vignette.

v20 (this zip is named v19 -> now v20): speed ribbons are attached to the fish's real fin tips (found from the model geometry; longer fins = thicker ribbons),
faint outer flow lines only after a long hard run; "🎬 Test" button (bottom-left) runs any event on the followed fish and spawns a predator/prey/rival if needed;
click-drag + wheel/pinch work in Drive mode; chunks use the eaten fish's real colours (vertex colours/textures); slow-mo only for the fish you follow/drive;
prop inspection uses the normal chase camera and moves on to a different prop when repeated; big prey is clamped and shaken in the jaws (no shrinking);
Drive camera now tilts up/down with Q/E.


FISH KIT EDITION (V2)
--------------------
- Fish Kit animation is used for species marked as Fish Kit in the Store.
- Fish Kit models are loaded lazily: importing a fish folder registers the species catalogue; the GLB and companion textures are decoded only when that species is first stocked.
- To add the full Fish Kit catalogue, open Files > Models & asset packs > Import a Fish Kit fish/ folder and select the `fish` folder from the Fish Kit download. The folder must contain files such as `abeny.glb`, `abeny_lo.glb`, `abeny_head.webp`, and `abeny_cover.webp`.
- Ordinary custom GLB files can be added with the separate multi-file importer. Companion `_lo.glb`, `_head.webp`, `_cover.webp`, and `_blind.webp` files are not treated as separate models.
- The Objects Kit is bundled under `kit-objects/objects/`; its CC0 license is in `kit-objects/LICENSE.txt`.
- Fish Kit uses metres internally; the Aquarium Studio scene uses centimetres. The adapter performs this conversion and keeps fish positions in scene centimetres.
- Performance defaults disable the additional transparent-fin render pass. Fish Kit LOD is switched to low detail if measured FPS drops below 30 and returns to automatic LOD above 44 FPS. Enhanced pectoral-fin motion is limited to groups of 24 or fewer fish.

For the updated V2 integration notes, read README-V2.txt.


ASSET LOCATIONS (V2)
--------------------
The app supports both project-local assets and a permanent external asset folder.

Recommended project folders:
  assets/fish/       Fish Kit species GLBs and matching _lo.glb / _head.webp / _cover.webp files
  assets/objects/    Object Kit GLBs (keep the kit's internal objects/ folder if present)
  assets/props/      Other decorations and props
  assets/squid/      Squid kit files (kit-specific support may be required)
  assets/shrimp/     Shrimp kit files (kit-specific support may be required)

Backward compatibility:
  fish/              Existing legacy Fish Kit folder is still detected.
  kit-objects/objects/ Existing Object Kit folder remains supported.

This build has already placed the supplied Abeny files in assets/fish/ and the
26 supplied Object Kit models in assets/objects/objects/. You do not need to
move those files again.

To register a folder anywhere on your PC, open Files > Asset locations > Choose folder.
Choose the parent folder containing fish/, objects/, or other model folders. The browser
remembers the folder handle on this PC; if permission is requested again, allow read access.
Use Rescan external folder after adding more files.

The browser's folder permission is local to that browser profile. Do not delete the original
asset folders after registering them.
