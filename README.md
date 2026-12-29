# Gundam Arsenal Base — Tactical Command Terminal

An unofficial, non-commercial 1:1 browser practice replica of **Mobile Suit Gundam Arsenal Base (機動戦士ガンダム アーセナルベース)** built by **evilgouki** for practicing real Japanese arcade mechanics, touchscreen swipe muscle memory, and bilingual cabinet terminology on **Desktop, Mobile, and iPhone Duo / Split-Screen**.

**Live Playtest:** [https://dragoonant.github.io/gundam-arsenal-base/](https://dragoonant.github.io/gundam-arsenal-base/)  
**Audio Audition:** [sounds.html](https://dragoonant.github.io/gundam-arsenal-base/sounds.html)

---

## Arcade 3D Battlefield (`v2.0.0`)
- **Full Three.js 3D Arcade Monitor (`3D` default + instant `3D / 2D` toggle):** Real textured **Hunyuan3D `.glb` Mobile Suits & Structures** (`16` iconic MS chassis + `4` Allied/Enemy Bases & Battleships, meshopt + WebP compressed) fighting on **4 2K textured 3D terrain arenas** (`Space`, `Ground`, `Desert`, `Water`) framed by seamless **2K panoramic sky domes** and **PMREM studio reflections**.
- **Volumetric Bloom VFX & Projected Arcade HUD:** `EffectComposer` + `UnrealBloomPass` 3D beam bolts, crescent beam-saber slashes, piercing mega-particle cylinders, shockwaves, multi-stage explosions, catapult drop pillars, glowing emerald `×0.20` Base Defense Zones, parabolic 3D lock-on arcs, orbiting escort drones, crisp projected HP/Role bars, floating damage pops, and a real-time Corner 2-Lane Tactical Radar Minimap.
- **Arcade Camera & Quality Controls:** 5 camera presets (`CMD`, `ACT`, `L-LANE`, `R-LANE`, `TOP` — cycle with `V`, reset with `C`), dramatic SP/Base-fall action cuts + camera shake, full mouse/touch orbit/pan/zoom, and `Auto / High / Med / Low` quality tiers.

## Authentic 1:1 Arcade Mechanics
- **180-Count Real-Time 2-Lane Battle (`10 Hz` deterministic engine):** Left Base (`30%`) + Right Base (`30%`) + Battleship (`40%`) Force Gauge, dynamic deployment zone expansion when an enemy Base falls, midfield center divider with open Battleship Aprons, and optional Pre-Match Map Events.
- **Role Triangle & Defender Tech:** **Annihilation (`殲滅` ×2.0 vs Defense)**, **Suppression (`制圧` ×1.7 vs Bases/Ship)**, and **Defense (`防衛` ×2.0 vs Suppression, ×0.20 Base protection aura while stationed, Cost-3 Lane Relocation `拠点移動` with lock-drop)**.
- **Shared Cost Economy & Tempo:** Start at 15 Cost (Cap 25, +1 / 2.4s), **Early-Deploy `+2` Cost (`先制出撃`)** in counts 180–175, **30s Repair**, and **Climax Boost** (+1 / 2.0s at 60s left, Ship ≤ 50%, or both Bases lost).
- **Modern Arcade Systems:** **MS Abilities (`MSアビリティ`)**, **SP Special Attacks (`戦術技`)** with the interactive two-sided **Attack Boost (`×1.3 / ×1.1`) vs Defense Guard (`×0.7 / ×0.9`) Timing Bar**, **Unite / Partner SP (`連携戦術技`)**, **Link Abilities (`リンクアビリティ`)**, **12 Main & Sub Tactics Cards (`作戦カード`)**, **SQUAD RUSH** (+12 Cost, 35 Cap, ×2 SP, +20% stats, Squad SP), and **Echoes Beat Level (`ビートレベル` + Resonance SP)**.
- **Roster & Practice Suite:** **55 Mobile Suits + 51 Pilots + 16 Links + 12 Tactics + 6 Meta Decks** (`2-2-1`, `3-1-1`, `1-3-1`, `2-1-2`), **Bilingual `JP+EN / JP / EN` toggle**, **6-Lesson Arcade Practice Dojo** (starting with visual Card Anatomy & 2-Lane Board Tour + Live Coach), **4-Tier Tactical AI**, **Rank Match Ladder**, **★1–★5 Challenge Mode**, **Deck Builder with Link Calculator**, **Card Terminal Dispense**, **Replay Viewer**, and **`gab-save` Autosave + Continue**.

## Controls (Touch, Mouse & Keyboard)
- **Sortie (`出撃`):** Drag any Ready card from the **Virtual 5-Bay Card Reader** onto the 2-lane battlefield (or tap a Ready slot, then tap the map). Watch the live Lock-On Tether preview!
- **MS Ability (`MSアビリティ`):** Swipe **UP** on an active card, tap `↑ AB`, or press `Q`.
- **SP Special Attack (`戦術技`):** Swipe **DOWN** on an active card, tap `↓ SP` / `UNITE` / `RES-SP` / `SQ-SP`, or press `Space`. Tap anywhere or press `Space` during the Timing Bar for **PERFECT**!
- **Defender Relocate (`拠点移動`, Cost 3):** Swipe **SIDEWAYS** on an active Defense unit, tap `↔ MOVE (3)`, or press `R`.
- **Tactics & Squad Rush:** Tap Main/Sub Tactics (`T` / `Y`) and `SQUAD RUSH` (`G`).
- **3D Camera Navigation:** Mouse wheel zoom, Right-drag (or `Shift` + Left-drag) to orbit, Middle-drag to pan, 2-finger pinch/twist on touchscreens, `V` to cycle camera presets (`CMD / ACT / L-LANE / R-LANE / TOP`), `C` to reset camera, or click `3D / 2D` in the header to toggle classic 2D tactical view.
- **Inspect Any Card:** Mouse hover or touch tap-and-hold (~380ms) opens in-place `CardZoom` with an automatic Keyword & Link Glossary.
- **Skip Effect Announcements:** Click or tap anywhere on the overlay (or press `Space` / `Enter`).

## Local Development
```bash
npm install
npm run dev       # Local dev server (port 5187)
npm run gate      # Typecheck, data validation, Vitest rules, invariant sim, look & art gates
npm run e2e       # Multi-viewport Playwright E2E suite (port 4187)
npm run build     # Production Vite bundle (index.html + sounds.html)
```

---

*Unofficial, non-commercial fan project by **evilgouki**. See [NOTICE.md](NOTICE.md).*
