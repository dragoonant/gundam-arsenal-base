# Gundam Arsenal Base — Agent Orientation

Unofficial, non-commercial 1:1 browser practice replica of *Mobile Suit Gundam Arsenal Base* by **evilgouki**.

## Key Documents
- `PLAN.md` — Locked owner decisions (D1–D10) and milestone status.
- `docs/spec/10-rules.md` — Canonical 1:1 arcade rules specification with stable rule IDs (`ARCH-*`, `FIELD-*`, `COST-*`, `ROLE-*`, `COMBAT-*`, `ABIL-*`, `SP-*`, `TACT-*`, `LINK-*`, `RUSH-*`, `BEAT-*`, `CLIMAX-*`, `WIN-*`).
- `docs/presentation-concept.md` — Rule 21 visual skin specification and "must not look like" gate.
- `STATUS.md` — Current build status, gate results, and known items (rewrite on every milestone, never append).
- `NOTICE.md` — Unofficial fan project notice.

## Standing Rules (Never Violate)
1. **Pure deterministic engine (`src/engine/`):** Fixed 10 Hz (`dt = 0.1s`), plain JSON state (`JSON.parse(JSON.stringify(state))` round-trips cleanly), seeded RNG (`sfc32`), zero DOM/React/wall-clock calls. Every displayed number comes from engine state/queries.
2. **Bilingual cabinet fidelity:** Support `JP+EN`, `JP`, and `EN` modes across the cabinet HUD, cards, drills, and glossary.
3. **Touch-first + Desktop + iPhone Duo:** Every action (drag Sortie, swipe-up MS Ability, swipe-down SP, swipe-sideways Defender Relocate, Tactics, Squad Rush, Timing Bar) works via touch, mouse, and keyboard. Rule 24 CSS + `selectstart`/`contextmenu` listeners forbid mobile text selection.
4. **Effect announcements & targets (Rule 40):** Every MS Ability, SP Special, Tactics Card, Squad Rush, Beat Level, and Pilot Skill trigger announces via a FIFO queue with source art, plain-English + JP headline, targeting arrows/reticles, and click-anywhere skip.
5. **No native tooltips (Rule 8):** Never use HTML `title` or SVG `<title>`. Use hover (mouse) / tap-and-hold (touch) in-place `CardZoom` with automatic keyword & link glossary (Rule 32).
6. **Privacy (Rule 11):** Credit `evilgouki` only. Never commit personal names or local user home paths.
7. **Image prompts (Rules 23 & 41):** Never include Rule 23 banned words in prompts; give every card a unique setting/background and multi-subject action where appropriate.
8. **GPU etiquette (Rules 10 & 17):** One GPU job at a time on EVILAEGIS; stop studio services when done.

## Commands (Windows PowerShell: use `npm.cmd` / `npx.cmd`)
- `npm.cmd run dev` — Local dev server (port 5187)
- `npm.cmd run build` — TypeScript check + production Vite build
- `npm.cmd test` — Vitest unit & rules suite
- `npm.cmd run validate:data` — Validate MS, Pilot, Link, Tactics, and Deck data
- `npm.cmd run sim` — Headless deterministic invariant & balance simulation
- `npm.cmd run ai:bench` — AI tier benchmark
- `npm.cmd run check:look` — Rule 21 / 24 / 8 skin & hygiene gate
- `npm.cmd run check:art` — Asset manifest verification
- `npm.cmd run gate` — Full local CI quality gate
- `npm.cmd run e2e` — Multi-viewport Playwright E2E suite (port 4187)
