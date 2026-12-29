# Gundam Arsenal Base — Status

**Release:** `v2.0.0` — Arcade 3D Graphics Overhaul  
**Repo:** `dragoonant/gundam-arsenal-base`  
**Live Pages:** `https://dragoonant.github.io/gundam-arsenal-base/`  
**Audio Audition:** `https://dragoonant.github.io/gundam-arsenal-base/sounds.html` (*not yet verified by ear*)  
**Last Updated:** 2026-12-29

## Completed Milestones (M0–M6)
- **M0–M5 (`v1.0.0`):** Full deterministic 10 Hz engine (`55 MS`, `51 Pilots`, `16 Links`, `12 Tactics`, `6 Meta Decks`, `4 Terrain Stages`, `6 Dojo Lessons`, `5 Challenges`, `4-Tier AI`), Virtual 5-Bay Card Reader, interactive two-sided SP Timing Bar, Bilingual `JP+EN/JP/EN`, Desktop/Mobile/iPhone Duo split, `gab-save` autosave, 122 Flux Studio WebP card/playmat artworks, 24 Audio Studio MP3s, independent rules audit + regression tests, and initial GitHub Pages deployment.
- **M6 (`v2.0.0` · Arcade 3D Graphics Overhaul):**
  - Generated **20 clean 3D concepts** (`16` iconic MS chassis + `4` Allied/Enemy Bases & Battleships) and **8 2K stage floor & panoramic skybox WebP textures** via Flux Studio (`FLUX.2 klein`), contact-sheet QC'd.
  - Generated **20 textured 3D Hunyuan3D `.glb` models** (`Hunyuan3D-2.1` shape + `Hunyuan3D-2.0` paint), normalized to `y = 0` & unit height, compressed with `512px` WebP + `EXT_meshopt_compression` via `@gltf-transform` + `meshoptimizer`.
  - Built full **Three.js 3D Arcade Battlefield** (`src/scene/*`): single persistent `WebGLRenderer`, `RoomEnvironment` PMREM IBL, `EffectComposer` + `UnrealBloomPass`, enclosed 2K panoramic sky domes + textured battle decks, volumetric 3D beam/saber/mega-beam/explosion/catapult/lock-on VFX, dramatic SP/Base-fall action cuts, 5 camera presets + Rule 27 mouse/touch camera controls, 3D raycast drag-to-deploy, `Auto/High/Med/Low` quality tiers, instant `3D / 2D` toggle, projected crisp 2D HP/Role/Damage overlay, and Corner 2-Lane Tactical Radar Minimap.

## Verification Gates
- `npm run gate`: **6/6 PASS** (`tsc --noEmit`, `validate:data`, `vitest` 13/13, `sim` 20 games / 0 invariant failures, `check:look`, `check:art` 122 cards/playmats + 8 2K 3D env textures + 20 meshopt 3D GLBs)
- `npm run ai:bench`: **PASS** (`newtype vs novice` 16–0, `ace vs novice` 16–0, `newtype vs pilot` 12–0)
- `npm run e2e`: **6/6 PASS** across 6 viewports + touch + Rule 22 save reload + Rule 24 no-select + Rule 33 Deck Builder + Rule 38 Dojo + Rule 40 FX skip + Rule 42 release badge + v2.0.0 3D WebGL mount / Camera Presets / Quality / 3D-2D Toggle.
- Audio verification: **not yet verified by ear** on `sounds.html`.
