# Fish Animation & Behaviour Overhaul

## Changes in this build

- Fish Kit actors now smooth their target heading and position before applying body pose. Turn-rate input is filtered and bounded to reduce head snaps caused by noisy simulation headings.
- Fish Kit body-length physics now follows Aquarium Studio's current per-species and global fish-size settings while preserving the model's built geometry scale.
- Fish Kit species orientation corrections are stored separately in `localStorage` and applied to the outer actor group. The inspector's Turn around, Rotate 90°, Flip upright and Reset species orientation controls now target Fish Kit actors as well as legacy GLB fish.
- Fish Kit fish no longer receive the legacy guessed fin-tip ribbon trails or generic speed streak particles. The old effect guessed fin locations from arbitrary outer vertices and produced detached, oversized ribbons. A future wake effect should use verified fin sockets and short-lived paired vortex cues rather than long continuous streaks.
- Fish Kit individual tint controls now multiply the actor's material colours while preserving each material's original base colour.
- Mass schools now default to 18% of the species' tank-adjusted reference length (minimum 2 cm). The size can be changed globally when adding a school and independently for each existing school.
- Global Fish size, Swim speed, Schooling tightness, Activity and Fish rest at night now also affect instanced mass schools.
- School size settings are retained when changing school counts and when saving/loading aquarium state.

## Validation

- `node --check` passed for the modified JavaScript files.
- `node tests/proc.test.js` passed: 249 procedural builds, 0 bad, no missing habitat keys.
- `node tests/sim.test.js` reports 74 failures in its existing stochastic simulation stress checks; the simulation core was not changed in this overhaul, so this is not evidence that the new Fish Kit adapter caused those failures. It should be investigated separately.
- `node tests/smoke.js` could not run because Playwright is not installed in this environment.
- A full browser/WebGL and real-PC FPS test remains necessary.
