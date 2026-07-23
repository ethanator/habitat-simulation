# Habitat Simulation

A 3D habitat food-chain simulation: a Rust ECS core compiled to WebAssembly drives the
ecosystem, rendered in the browser with Three.js. Watch it run in free-camera observer
mode, or possess any animal directly and play as part of the food chain yourself.

## Features

- **Food chain**: Grass → Alpaca / Deer → Wolf, Fox. Wolf hunts both Alpaca and Deer; Fox
  is a smaller mesopredator that competes with Wolf for Alpaca only.
- **Full life cycle** per animal: foraging/hunting, two-parent reproduction with gestation
  and litters, aging, and death by starvation, predation, or old age.
- **Biomes**: Grassland, Forest (cover — slower movement, shorter detection range, less
  plant growth), and Rocky (slower movement, minimal plant growth) zones affect movement
  speed, predator/prey detection, and plant regrowth.
- **Two camera modes**: free/god-mode observer (pause, time-scale, click to possess) and
  third-person possession of any clicked animal (WASD movement, contextual eat/attack).
- Real animated CC0 wildlife models and terrain props — see [`assets/LICENSES.md`](assets/LICENSES.md).

## Getting started

Prerequisites: [Rust](https://rustup.rs/) + the `wasm32-unknown-unknown` target,
[wasm-pack](https://rustwasm.github.io/wasm-pack/installer/), and
[Node.js](https://nodejs.org/).

```sh
rustup target add wasm32-unknown-unknown
cd web
npm install
npm run dev
```

This builds the Rust simulation to WebAssembly and starts the Vite dev server — open the
printed `localhost` URL in a browser.

Run the native simulation test suite (no browser/wasm needed):

```sh
cargo test -p sim
```

## Controls

| Action | Input |
| --- | --- |
| Orbit / zoom (observer mode) | Mouse drag / scroll |
| Possess an animal | Click it while in observer mode |
| Move (possessing) | WASD |
| Eat / attack (possessing) | Action key (see on-screen HUD) |
| Release possession | Esc |
| Pause / play, time-scale | HUD buttons |

## Project structure

- `crates/sim/` — headless Rust simulation core (ECS via `hecs`), no wasm dependency.
- `crates/sim-wasm/` — thin `wasm-bindgen` shim exposing the simulation to JavaScript.
- `web/` — Vite + TypeScript + Three.js frontend.
- `assets/` — 3D models and terrain props (see [`assets/LICENSES.md`](assets/LICENSES.md) for provenance).

## License

Code is licensed under the [MIT License](LICENSE). Third-party 3D assets under `assets/`
are CC0 (public domain) — see [`assets/LICENSES.md`](assets/LICENSES.md) for sources.
