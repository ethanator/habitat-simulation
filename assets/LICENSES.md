# Asset Provenance

## Wildlife models (Deer, Wolf, Alpaca, Fox)

Source: Quaternius, "Ultimate Animated Animal Pack"
https://quaternius.com/packs/ultimateanimatedanimals.html

License: **CC0** (public domain).

Used: `Deer.gltf`, `Wolf.gltf`, `Alpaca.gltf`, `Fox.gltf` (copied from
`assets/downloads/ultimate-animated-animals/` into `assets/models/`). Each is a
self-contained glTF file (base64-embedded buffers, no external textures — vertex-colored)
with a shared animation rig (`Idle`, `Walk`, `Eating`, `Death`, plus species-specific
attack/gallop clips).

Not used: the pack's other 8 animals (Bull, Cow, Donkey, Horse, Horse_White, Husky,
ShibaInu, Stag) — kept in `assets/downloads/` but not copied into `assets/models/`.

## Rabbit model (evaluated, not used)

Source: `https://poly.pizza/m/irZjWFARyl` ("Bunny" by Quaternius)

License: CC0.

On inspection (`Rabbit.glb`, in `assets/downloads/ultimate-animated-animals/`), this
turned out to be a bipedal humanoid character rig (animation clips: `Idle`, `Walk`, `Run`,
`Jump`, `Punch`, `Wave`, `Weapon`, `Yes`, `No`) from Quaternius's character-animation
library, not a quadruped animal. It does not fit the wildlife rendering pipeline (which
expects a quadruped rig) and was **not used**. The small-fast-herbivore role in the
simulation is filled by Alpaca instead — see the project plan for the full story of why
no rabbit model was used.

## Terrain dressing (trees, rocks)

Source: Kenney, "Mini Forest"
https://kenney.nl/assets/mini-forest

License: **CC0** (public domain).

Downloaded directly via its static zip URL into `assets/downloads/mini-forest/`.
