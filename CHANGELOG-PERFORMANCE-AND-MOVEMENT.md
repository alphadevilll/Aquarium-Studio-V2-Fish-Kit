# Aquarium Studio V2 — Performance, Movement & UI Update

## Fish animation stability
- Fixed FishActor's externally-driven yaw handling. When Aquarium Studio supplies a movement heading, FishActor no longer damps that heading toward zero.
- The aquarium brain now advances on a fixed 60 Hz simulation step with render interpolation for Fish Kit actors.
- Fish Kit body animation advances on a stable clock; distant actors use a 30 Hz animation budget when the live actor count is high.
- Removed the second position-smoothing layer from Fish Kit actors so the rendered body follows the interpolated simulation pose without extra lag.
- The automatic Fish Kit LOD threshold now reacts sooner to low frame rates.

## Movement and navigation
- Free-swimming fish receive a gentle independent depth target that changes periodically, encouraging travel between lower, middle and upper water rather than staying in one horizontal layer.
- The existing small-fish cover behaviour is retained; the stuck/level watchdog now encourages a vertical change sooner.
- Decor obstacle checks now use an X/Z spatial grid instead of scanning every decoration for every fish.
- Nearby solid decor is checked against its actual mesh along the fish's forward corridor. Hollow arches and loop-shaped props can therefore be passed through when the fish's path fits the opening.
- Plants are treated as soft cover rather than solid collision walls, so fish can enter vegetation.

## Schools
- New mass schools default to 8% of the source fish size (previous default was 18%).
- The school size control allows smaller values down to 2.5%; users can still enlarge schools manually.
- School size variation is reduced so groups look more coherent.
- Schools of up to 300 instances update their steering every frame; larger groups use a two-phase budget.
- School vertical wander is stronger while retaining the instanced low-poly rendering path.

## UI organisation
- Existing settings sections are now collapsible and remember their open/closed state during the session.
- Fish settings are grouped into Movement & size, Behaviour & feeding, Advanced animation, and Simulation clock.
- Long Decor, Habitats and Files panels are grouped by their existing headings. No feature controls were removed.

## Validation
- All JavaScript files pass `node --check`.
- Procedural asset test: 249 builds, 0 bad; no missing habitat keys.
- Local HTTP smoke test: index and key JavaScript modules return HTTP 200.
- Full browser/WebGL validation is still required on the target PC. Playwright is not installed in the build environment, so no claim is made that visual frame pacing or FPS has been benchmarked here.
