# Presentation Concept — Mobile Suit Tactical Command Terminal

Rule 21 worksheet for **Gundam Arsenal Base — Tactical Command Terminal**.

## One-Line Presentation Concept
A glowing **Bandai Arcade Tactical Command Monitor** mounted over an illuminated **5-Bay Physical Card Scanner Deck** — brushed dark titanium bezel (`#0a1220`), crisp luminous telemetry cyan (`#2de2e6`), warning amber (`#ffb703`), crimson threat red (`#ff3358`), tactical emerald (`#22e58b`), angled mecha caution chevrons, holographic 2-lane radar grid, and a dual-sided kinetic SP timing gauge (`ATTACK BOOST` vs `DEFENSE GUARD`).

## Must Not Look Like
1. **`bastion-line`** — Dark muted military carrier bridge in 3D with slate-brown industrial panels.
2. **`gundam-forge`** — Bright comic-book cel-shaded TCG playmat with `Chakra Petch` + thick black comic ink outlines (`2px solid #050811`).
3. **`great-hero-forge` (Eiketsu Taisen)** — Ukiyo-e crimson/gold lacquer scroll cabinet with brush calligraphy.
4. **`altered-forge`** — Warm parchment Cartographer's Tumult Atlas with serif headings.
5. **`poke-forge`** — Bright championship stadium blue/yellow rounded cards.

## Visual Tokens
- **Display & HUD Typeface:** `Rajdhani` (sharp geometric mecha telemetry numerals & headings)
- **Japanese Cabinet Labels:** `Noto Sans JP` (crisp arcade kanji for `出撃`, `殲滅`, `制圧`, `防衛`, `戦術技`, `作戦カード`)
- **Telemetry / Countdown / Cost Mono:** `JetBrains Mono` (tabular lining digits so `0` never reads as `o`)
- **Surface Palette:**
  - Deep Command Slate: `#070e1a`
  - Bezel Titanium: `#0f1a2c`
  - Panel Alloy: `#15243b`
  - Telemetry Cyan (Player / Radar): `#2de2e6`
  - Annihilation Crimson (`殲滅`): `#ff3b5c`
  - Suppression Amber (`制圧`): `#ffb703`
  - Defense Emerald (`防衛`): `#22e58b`
  - SP / Squad Rush Violet: `#b56bff`
  - Climax Boost Flare: `#ff6b2b`
- **Frame & Card Geometry:** Chamfered 45° tactical corners (`clip-path`), glowing edge hairlines, physical scanner-bay slot LEDs that pulse cyan when ready to sortie, amber during cost charge, crimson on repair countdown, and violet when SP/Ability is primed.
- **No 8-bit/16-bit look (Rule 29):** Smooth anti-aliased high-DPI Canvas 2D + crisp vector HUD, never pixelated fonts or dither fills.
- **No native tooltips (Rule 8), no mobile text selection (Rule 24).**

## Automated Look Gate (`tools/check-look.mjs`)
Verifies:
- Zero `Chakra Petch`, `Cinzel`, `Alegreya`, or `image-rendering: pixelated` tokens.
- Rule 24 CSS (`user-select: none`, `-webkit-touch-callout: none`, `-webkit-tap-highlight-color: transparent`) present.
- Zero HTML `title=` attributes or SVG `<title>` elements in `src/`.
- Release badge (`data-testid="release-version-badge"`) rendered on title screen.
