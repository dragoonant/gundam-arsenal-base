# Gundam Arsenal Base — Status

**Release:** `v1.0.0` — Full 1:1 Arcade Edition  
**Repo:** `dragoonant/gundam-arsenal-base`  
**Live Pages:** `https://dragoonant.github.io/gundam-arsenal-base/`  
**Audio Audition:** `https://dragoonant.github.io/gundam-arsenal-base/sounds.html` (*not yet verified by ear*)  
**Last Updated:** 2026-12-28

## Completed Milestones (M0–M5)
- **M0:** Scaffolded Vite + React 19 + TS strict + Zustand + Vitest + Playwright (`PW_PORT=4187`), `PLAN.md` (D1–D10), `docs/spec/10-rules.md`, `docs/presentation-concept.md`, `NOTICE.md`, and `.github/workflows/deploy.yml`.
- **M1:** Deterministic 10 Hz plain-JSON engine (`src/engine/`), 55 Mobile Suits, 51 Pilots, 16 Link Abilities, 12 Tactics Cards, 6 Meta Decks (`2-2-1`, `3-1-1`, `1-3-1`, `2-1-2`), 4 Terrain Stages, 6 Dojo Lessons, 5 Challenge Scenarios, and 4-Tier Tactical AI (`novice`/`pilot`/`ace`/`newtype`).
- **M2 & M3:** 2.5D Canvas Arcade Cabinet (`60fps`), Virtual 5-Bay Card Reader with drag-to-sortie + live Lock-On Tether + Swipe UP (MS Ability) / DOWN (SP) / SIDEWAYS (Defender Relocate), interactive two-sided SP Timing Bar, Bilingual `JP+EN / JP / EN` toggle, Desktop / Mobile / iPhone Duo split layout, `gab-save` Rule 22 autosave + Continue, Rule 40 FIFO Effect Announcements + SVG targeting arrows + click-anywhere skip, Rule 32 hover/long-press `CardZoom` + auto glossary, Lesson 1 visual Card Anatomy & 2-Lane Board Tour + 5 Live Drills + Live Coach, Visual Card-Grid Deck Builder with Link & Role-Ratio calculator, Rank Match Ladder, ★1–★5 Challenge Mode, Card Terminal Dispense, and Deterministic Replay Viewer.
- **M4:** Generated all **122 bespoke Flux Studio (`FLUX.2 klein`) WebP artworks** (`55 MS + 51 Pilots + 12 multi-subject Tactics + 4 Stage Playmats`, contact-sheet QC'd with 6 re-rolls verified) and **24 Audio Studio MP3s** (`19 multi-take sa3-sfx` + `5 ace-flash music tracks`, FFmpeg loudness-levelled to `-18`/`-16 LUFS`). All GPU studio services stopped.
- **M5:** Independent read-only rules audit caught & fixed 12+ edge cases locked with regression tests; all automated gates & multi-viewport Playwright E2E passing; deployed to GitHub Pages.

## Verification Gates
- `npm run gate`: **6/6 PASS** (`tsc --noEmit`, `validate:data`, `vitest` 13/13, `sim` 20 games / 0 invariant failures, `check:look`, `check:art` 122/122)
- `npm run ai:bench`: **PASS** (`newtype vs novice` 16–0, `ace vs novice` 16–0, `newtype vs pilot` 12–0)
- `npm run e2e`: **5/5 PASS** across 6 viewports (`3440×1440`, `1920×1080`, `1280×720`, `1024×768`, `390×844`, `844×390`), touch, Rule 22 save reload, Rule 24 no-select, Rule 33 Deck Builder, Rule 38 Dojo, Rule 40 FX skip, Rule 42 release badge.
- Audio verification: **not yet verified by ear** on `sounds.html`.
