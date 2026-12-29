# Gundam Arsenal Base — Development Plan

This file owns every locked owner decision. Rewrite, never append.

## 1. Locked Owner Decisions (2026-12-28)

| # | Topic | Decision | Source |
|---|---|---|---|
| D1 | Battlefield engine | **2.5D Canvas Arcade Cabinet** (inspired by Eiketsu Taisen `great-hero-forge`): 60fps touchscreen battlefield with animated mecha sprites, crisp range/lock-on overlays, Virtual 5-Bay Card Reader, and seamless Desktop / Mobile / iPhone Duo split | Owner A1, 2026-12-28 |
| D2 | Ruleset era | **Current Japanese Arcade Meta (1:1)**: Core 5v5 (5 MS + 5 Pilots + 2 Tactics), 2 Lanes + Shared Battleship Apron, Role Triangle (Annihilation / Suppression / Defense), Defender `×0.2` Aura + Cost-3 Relocation, Early-Deploy `+2`, Climax Boost, MS Abilities, SP Special Attack with Two-Sided Timing Bar, Partner/Unite SP, Link Abilities, Main & Sub Tactics Cards, **Squad Rush**, and **Beat Level / Resonance SP** | Owner A2, 2026-12-28 |
| D3 | Art & Audio pipeline | **Full-proportion anime mecha & pilot arcade card art** via local **Flux Studio (EVILAEGIS, port 7880)** + **Audio Studio (port 7890)** multi-take SFX & seamless looping music (one GPU job at a time, stopped when done; distinct backgrounds per Rule 41; contact-sheet gated per Rule 13) | Owner A3 & A4, 2026-12-28 |
| D4 | GitHub & Pages | Public repo `dragoonant/gundam-arsenal-base`, deployed to GitHub Pages (`gh-pages` branch via `.github/workflows/deploy.yml`) after each milestone | Owner A4, 2026-12-28 |
| D5 | IP Posture | **Mallet posture**: real Gundam MS/Pilot/Ability/Link/Tactics/SP names & authentic arcade stats; all prose & UI copy in our own words; original generated art & audio; unofficial non-commercial fan project notice (`NOTICE.md`, credit `evilgouki`) | Owner A4, KB Rules 3 & 18 |
| D6 | Presentation concept | **Mobile Suit Tactical Command Terminal**: bilingual `JP+EN` / `JP` / `EN` arcade cabinet HUD, metallic-slate & luminous cyan/amber/crimson tactical display, distinct from `bastion-line`, `gundam-forge`, `great-hero-forge`, and `altered-forge` | Owner A4, KB Rule 21 |
| D7 | Roster & Decks | ~50 iconic Mobile Suits + ~50 Pilots across flagship Gundam series (UC 0079 / Zeta / CCA / Unicorn, SEED, 00, IBO, Wing, WfM, G) + 12 authentic Tactics Cards + 6 ready-to-play competitive meta decks (`2-2-1`, `3-1-1`, `1-3-1`, etc.) | Owner A4, 2026-12-28 |
| D8 | Input & Mobile | Full touch (multi-finger drag/swipe on battlefield & Virtual Card Reader), mouse, and keyboard controls from first playable; Desktop, Mobile Portrait/Landscape, and iPhone Duo split-screen modes | KB Rules 24, 28, 36 |
| D9 | Save key | `gab-save` (in-progress match snapshot + replay commands + progression/dojo progress in separate `gab-progress` key) | KB Rule 22 |
| D10 | Stack | Vite + React 19 + TypeScript (strict) + Zustand + Canvas 2D + Vitest + Playwright | KB Recipe |

## 2. Milestones

| # | Milestone | Done When | Status |
|---|---|---|---|
| M0 | Scaffold, specs, GitHub repo + Pages workflow | `npm run build` green, repo created | done |
| M1 | Pure 10 Hz engine, ~100-card roster + 12 Tactics + 6 Meta Decks, rule-ID tests, invariant sim | `validate:data`, `vitest`, `sim` (200 games, 0 invariant failures) | done |
| M2 | First Playable: 2.5D Canvas Arcade Cabinet, Virtual 5-Bay Card Reader, Swipe/Drag Gestures, SP Timing Bar, Bilingual JP+EN, Desktop/Mobile/iPhone Duo, 4-Tier AI, `gab-save` Continue, FIFO Effect Announcements & Targeting Arrows, In-Place CardZoom + Glossary | Full playable match on Pages + Playwright smoke | done |
| M3 | Arcade Practice Dojo (Lesson 1 Card Anatomy & Board Tour + 6 Hands-On Drills + Live Coach), Deck Builder (Link & Role-Ratio telemetry), Rank Match Ladder, Challenge Mode, Card Terminal, Replay Viewer, Cut-In Overlays | All modes playable & verified | done |
| M4 | Local Flux Studio card art & playmat (contact-sheet gated, Rule 41 distinct backgrounds) + Audio Studio multi-take SFX & seamless looping music + `sounds.html` | `check:art` green, audio levelled, studios stopped | done |
| M5 | Independent read-only rules audit, AI bench, multi-viewport Playwright E2E, live Pages check, KB update | Full `npm run gate` & `npm run e2e` green, live site verified, KB updated | done |
