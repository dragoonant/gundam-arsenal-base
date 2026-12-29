# Gundam Arsenal Base — 1:1 Arcade Rules Specification

Canonical rules spec for the deterministic 10 Hz engine (`src/engine/`). Every test references a stable rule ID below. Ambiguities from community measurements are logged as `RULING:` entries rather than blocking development.

---

## 0. Engine Contract (`ARCH-*`)
- **ARCH-1 (Fixed Timestep):** Pure deterministic simulation stepped at `DT = 0.1` seconds (10 Hz). No `Math.random()`, `Date.now()`, or DOM references inside `src/engine/`.
- **ARCH-2 (Plain-JSON State):** `GameState` is strictly plain JSON (no classes, Maps, Sets, or functions). `JSON.parse(JSON.stringify(state))` deep-equals `state` at every tick.
- **ARCH-3 (Seeded RNG):** All combat rolls (crit, guard, dodge, map event) pull from an `sfc32` PRNG stored inside `GameState.rng`.
- **ARCH-4 (Command Dispatch):** `step(state, commands)` accepts an array of `Command` objects, validates legality, never throws on invalid commands (returns structured rejection reason), advances `0.1s` (unless paused during an interactive SP timing duel), and appends structured `BattleEvent` records to `state.events`.
- **ARCH-5 (Query Authority):** Every number displayed in the HUD (effective stats with terrain + links + buffs, sortie cost, SP cost, remaining repair seconds, force gauge %, legal actions, target lock lines) is computed by pure `src/engine/query.ts` functions.

---

## 1. Deck & Roster Structure (`DECK-*`)
- **DECK-1 (Composition):** Each side brings exactly **5 Mobile Suits (MS)** paired 1-to-1 with **5 Pilots (PL)** (forming 5 Sortie Units, slots `0..4`), plus **2 Tactics Cards** (1 **Main Tactics** `メイン作戦` + 1 **Sub Tactics** `サブ作戦`).
- **DECK-2 (Unit Cost & Combined Stats):** A Sortie Unit's deploy cost is `ms.cost + pilot.cost`. Its base stats are the sum of MS + Pilot for `mobility`, `ranged`, `melee`, and `hp`.
- **DECK-3 (Pilot Roles — 3 Types):**
  - `annihilation` (`殲滅` — Crimson): Hunts enemy units first; attacks structures only when no enemy unit is lockable in its lane/apron.
  - `suppression` (`制圧` — Amber): Locks and advances directly onto enemy Base/Battleship; ignores enemy units unless forced by `taunt` or `focus_fire`.
  - `defense` (`防衛` — Emerald): Deploys into a visible **Defense Zone (`防衛エリア`)** around an allied Base or Battleship; protects that structure and engages enemies entering its defensive engagement radius.
- **DECK-4 (MS Combat Type):** `melee` (`近距離`), `mobile` (`機動`), `ranged` (`遠距離`). Influences dash speed, base dodge/guard weights, and weapon range profiles.
- **DECK-5 (Terrain Aptitude):** Stages have terrain `ground` (`地上`), `space` (`宇宙`), `desert` (`砂漠`), or `water` (`水中`). Aptitude modifiers apply to Mobility, Ranged, and Melee: `S = ×1.10`, `A = ×1.05`, `B = ×1.00`, `C = ×0.95`.
- **DECK-6 (Rarity Tiers):** `C`, `R`, `M`, `P`, `U` (authentic arcade progression).

---

## 2. Battlefield Geometry & Lanes (`FIELD-*`)
- **FIELD-1 (2-Lane Coordinate Space):** Field coordinates run `y ∈ [0, 100]` (`y = 0` is Player Battleship end, `y = 100` is Enemy Battleship end) and `x ∈ [0, 100]` (`x < 50` is Left Lane `lane = 0`, `x >= 50` is Right Lane `lane = 1`).
- **FIELD-2 (Structures per Side — 30/30/40 Force Gauge):**
  - **Left Base (`左拠点`):** `x = 25`, `y = 30` (player) / `y = 70` (enemy). Represents **30%** of side Force Gauge.
  - **Right Base (`右拠点`):** `x = 75`, `y = 30` (player) / `y = 70` (enemy). Represents **30%** of side Force Gauge.
  - **Battleship (`戦艦`):** `x = 50`, `y = 8` (player) / `y = 92` (enemy). Represents **40%** of side Force Gauge.
  - `RULING: FIELD-2-HP | Base HP = 4200 each, Battleship HP = 5600 | Scales cleanly to 30/30/40 Force Gauge and authentic 180-count TTK with printed card stats (validated by 40-game sim).`
- **FIELD-3 (Lane Split & Shared Battleship Apron):** Units in midfield (`y ∈ [22, 78]`) stay in their assigned lane (`x ∈ [6, 46]` for Left, `x ∈ [54, 94]` for Right) and cannot chase across the center divider (`x = 50`). Inside either **Battleship Apron** (`y < 22` or `y > 78`), the lane divider opens so units can engage the Battleship or opposing defenders across the apron.
- **FIELD-4 (Structure Defense & Battleship Protection):**
  - While **both** allied Bases stand, the allied Battleship takes `×0.25` damage from all sources (still targetable if an attacker reaches the apron, matching modern arcade pressure rules). Once either Base falls, Battleship takes normal damage (`×1.0`).
  - Structures never regenerate HP. Bases and Battleships fire defensive turrets at enemies within structure weapon range (`range = 18` for Base, `22` for Battleship).
- **FIELD-5 (Dynamic Deployment Zone):** By default, a player can deploy into their own rear half (`y ∈ [10, 48]`). Destroying an enemy Base in lane `L` expands the player's legal deployment zone in lane `L` forward to `y <= 68`.
- **FIELD-6 (Pre-Match Map Event):** Optional arcade map event (disabled in Drills/Fixed scenarios, configurable in Match Setup) that starts one mirrored Base on each side at 50% HP.

---

## 3. Match Clock, Cost Economy & Climax Boost (`COST-*`, `CLIMAX-*`)
- **COST-1 (180-Count Clock):** Matches run for **180 counts** (`180.0` seconds, displayed as countdown `180` down to `0`).
- **COST-2 (Shared Deploy Cost):** Each side starts at **15 Cost**, capped at **25 Cost** (raised to **35** during Squad Rush). Cost regenerates at **+1 per 2.4 seconds** (`0.4167/s`).
- **COST-3 (Early-Deploy Bonus `先制出撃`):** Deploying your first unit while `timeRemaining >= 175.0` (counts `180..175`) grants **+2 bonus Cost** immediately (once per side per match).
- **COST-4 (Redeploy & Repair):** Defeated units enter Repair (`修理`) for a base **30.0 seconds** (modifiable by Pilot Skills, Tactics Cards, and MS Abilities). Redeploying after repair pays full unit cost again.
- **CLIMAX-1 (Climax Boost `クライマックスブースト`):** Activates automatically for the rest of the match when **any** of these occur: (a) `timeRemaining <= 60.0`, (b) either Battleship drops to `<= 50%` HP, or (c) either side loses both Bases.
- **CLIMAX-2 (Climax Boost Effects):** Cost regeneration speeds up to **+1 per 2.0 seconds** (`0.5/s`) for both sides, and music/HUD shifts to Climax tension state.

---

## 4. Roles, Targeting, Defender Aura & Relocation (`ROLE-*`)
- **ROLE-1 (Role Damage Multipliers):**
  - `annihilation → defense`: **×2.0**
  - `defense → suppression`: **×2.0**
  - `defense → annihilation`: **×0.7**
  - `suppression → defense`: **×0.7**
  - `suppression → structure`: **×1.7**
  - All other pairings (including `annihilation → suppression`): **×1.0**.
- **ROLE-2 (Target Lock Rules):**
  - `annihilation`: Locks nearest visible enemy unit in its lane (or apron) and retains lock until target is destroyed, cloaked, or leaves lane (e.g. Defender relocation). If no enemy unit is lockable in lane, locks nearest standing enemy structure (Base first, then Battleship).
  - `suppression`: Locks nearest standing enemy Base in its lane (or enemy Battleship if that lane's Base is destroyed). Ignores units unless overridden by `taunt` or `focus_fire`.
  - `defense`: Guarding its assigned structure (`base_left`, `base_right`, or `ship`), locks the highest-priority enemy unit (preferring `suppression`, then nearest) within `26` units of that structure.
- **ROLE-3 (Defender Aura `防衛エリア`):** While a `defense` unit is **stationed** inside its assigned structure's Defense Zone (radius `10` around the structure) and **not relocating or stunned**, that structure takes **×0.20 damage** from all attacks (including SP attacks!). Multiple defenders on the same structure do NOT stack. The instant a defender starts relocating or leaves the zone, the `×0.20` aura drops immediately.
- **ROLE-4 (Defender Relocation `拠点移動`):** A deployed `defense` unit can be swiped/commanded to relocate to another standing allied Base or Battleship for **3 Cost**. While traveling (speed scaled by Mobility), the `×0.20` aura is inactive, and crossing lanes breaks enemy locks on that defender (`ロック外し`).

---

## 5. Combat, Weapons, Guard, Crit, Flinch & Statuses (`COMBAT-*`)
- **COMBAT-1 (Main & Sub Weapons):** Each MS has a Main Weapon (`range 1..5`, `melee` or `ranged`) and optional Sub Weapon. Range in field units is `range * 7.5`. Units close to Main Weapon range; ranged units (`range >= 3`) kite/maintain standoff distance against `range 1` melee pursuers.
- **COMBAT-2 (Damage Formula):** Base hit damage scales from attacker's `melee` or `ranged` effective stat (`base * 0.24`), modified by Role Multiplier (`ROLE-1`), Buff/Debuff multipliers (multiplicative, uncapped), Guard (`×0.70`, or `×0.30` if MS carries a Shield), Critical (`×1.50`, ignores negative role multiplier `0.7`), and Defender Structure Aura (`×0.20`).
- **COMBAT-3 (Guard, Dodge & Crit Rolls):**
  - Guard chance: `12%` baseline (`28%` with Shield); disabled while stunned or berserk.
  - Dodge chance: scales with Mobility (`clamp((mobility - 200) / 2500, 0.03, 0.22)`), higher for `mobile` type vs ranged fire.
  - Crit chance: `8%` baseline (forced `100%` by certain finisher abilities).
- **COMBAT-4 (Flinch & Super Armor):** Hits apply brief flinch (`0.25s` ranged, `0.45s` melee) interrupting normal attacks unless unit has Super Armor / Squad Rush flinch immunity.
- **COMBAT-5 (Status Effects):** Supports `stun`, `stealth` (20s untargetable, broken on hit/attack), `taunt` (25s forced lock in radius), `focus_fire` (20s ally retarget + attack up), `weapon_break` (disables main weapon 15s), `undying` (survives lethal at 1 HP for 5s, once), `berserk` (attack ×1.35, no guard/dodge, +10s repair), `barrier` (absorbs fixed damage + debuff immune), `repair_extend` (+15s repair on kill), and timed stat buffs/debuffs (Red = strippable buffs, Blue = cleansable debuffs, Purple = permanent).

---

## 6. MS Abilities (`ABIL-*`)
- **ABIL-1 (Manual Swipe-Up Activation):** Manual MS Abilities spend Cost (`2..6` from shared Cost gauge) and trigger a `30.0s` cooldown (`60.0s` for Teleport Strike `強襲` / Remote Field `全弾発射` / `ファンネル`).
- **ABIL-2 (Auto On-Deploy Abilities):** Free abilities (`stealth` `隠密`, `debuff_pulse` `威圧`, `undying` `不屈`, `berserk` `トランザム/暴走`) trigger once per sortie automatically.
- **ABIL-3 (Implemented Authentic Ability Families):**
  - `concentrated_fire` (`集中砲火` — Cost 3, burst ranged volley + debuff)
  - `連撃` / `combo_strike` (Cost 3, multi-hit melee combo)
  - `pierce_beam` (`照射` — Cost 3, charged piercing line)
  - `area_blast` (`爆撃` / `誘導` — Cost 4, AoE blast on target/point)
  - `map_barrage` (`広域砲撃` — Cost 5, high-damage artillery circle anywhere)
  - `teleport_strike` (`強襲` — Cost 6, invulnerable leap to any point + AoE impact)
  - `stun_strike` (`砕撃` / `電撃` — Cost 3-4, damage + 4s stun or weapon break)
  - `dispel_strike` (`断砕` — Cost 3, damage + strips enemy red buffs)
  - `taunt_guard` (`誘導` / `鉄壁` — Cost 3-4, 25s taunt + damage reduction)
  - `self_buff` (`奇襲` / `強化` — Cost 3, 25s Mobility + Attack boost)
  - `ally_heal` (`補給` — Cost 4, area HP heal)
  - `summon_drones` (`増援` — Cost 3, summons allied escort drone unit, max 3)
  - `barrier_shield` (`鉄壁バリア` — Cost 3, damage absorption barrier)
  - `stealth_deploy` (`隠密` — Auto on deploy, 20s stealth)
  - `focus_order` (`縛撃` / `全軍集中` — Cost 4, allies retarget mark + stun/vuln)

---

## 7. SP Special Attacks & Two-Sided Timing Duel (`SP-*`)
- **SP-1 (Shared SP Gauge):** Each side shares an SP Gauge capped at **5.0** segments, filling **+1.0 segment every 20.0 seconds** (about 9 segments per 180-count match).
- **SP-2 (Swipe-Down Activation):** Triggering a unit's SP (`戦術技`) spends its SP cost (`2` standard, `3` AoE/pierce/Partner/Resonance) and locks onto its current target within SP range (`melee = 20`, `ranged/aoe = 36`, `line = 42`).
- **SP-3 (Interactive Two-Sided Timing Bar Minigame):**
  - Activating an SP pauses battlefield timers and opens a **1.6-second oscillating Timing Bar** (matching the real Bandai cabinet!).
  - **Attacker** taps/presses `Space` to lock Boost: **PERFECT (`×1.30`)**, **GOOD (`×1.10`)**, or **NORMAL (`×1.00`)**.
  - **Defender** (human player when enemy casts SP; AI scales by difficulty tier) taps/presses `Space` to lock Guard: **PERFECT GUARD (`×0.70`)**, **GOOD GUARD (`×0.90`)**, or **MISS (`×1.00`)**.
  - Auto-resolves cleanly on timeout or in `?fast` / headless sim mode.
- **SP-4 (SP Damage Formula):** `sp.power * 0.095 * attackerTiming * defenderTiming * spPowerBuff * roleMult * defenderStructureAura * crit`. SP attacks ignore normal ranged/melee attack stats (scaled instead by `spPower` buffs).
- **SP-5 (Partner / Unite SP `連携戦術技`):** When a unit with a Partner SP has its designated partner MS deployed simultaneously on the field, it may fire its upgraded **Unite SP** (once per sortie, higher power + dual cut-in!).

---

## 8. Pilot Skills & Link Abilities (`PILOT-*`, `LINK-*`)
- **PILOT-1 (Automatic Triggered Skills):** Each pilot has an authentic triggered skill (`on_deploy`, `on_lock_unit`, `on_lock_base`, `on_kill`, `hp_below_50`, `on_ability`, `on_sp`, `periodic_30s`, `on_ally_retreat`, `same_target_ally`, `on_relocate`) with explicit internal cooldowns and typed log events so the HUD announces every proc (Rule 40).
- **LINK-1 (Deck-Build Link Abilities `リンクアビリティ`):** Every MS and Pilot carries 2 Link tags (Slot 1 = Series Link e.g. `機動戦士ガンダム`, `機動戦士ガンダムSEED`, `水星の魔女`; Slot 2 = Combat/Trait Link e.g. `多彩な戦術`, `的確な一撃`, `戦況を変える力`, `肉薄する戦い`, `圧倒的な火力`, `SQリンク`).
- **LINK-2 (Activation Thresholds):** Links activate automatically at match start when `>= threshold` cards (`2`, `3`, or `4`) in the 10-card deck share the tag. Active links apply multiplicative stat boosts (`small ×1.10`, `medium ×1.20`) to all cards carrying that link (or team-wide for Type-Count links) and unlock Squad Rush (`SQリンク` 3+ cards).

---

## 9. Tactics Cards, Squad Rush & Beat Level (`TACT-*`, `RUSH-*`, `BEAT-*`)
- **TACT-1 (Main + Sub Tactics Cards `作戦カード`):** Each side picks 1 Main + 1 Sub Tactics card. Free to activate, **once per match each**, instant effect with full-screen announcement banner:
  - Main examples: *Emergency Repair* (all repairing units `-25s`), *Neutralize* (strip all enemy buffs + `+1.0 SP`), *Supply Line* (team heal + `+1.0 SP`), *SP Overclock* (`×2` SP regen for 45s), *Tactical Cost Surge* (`+6` Cost + `+1.0 SP`), *Full-Scale Assault* (allies attack `×1.25` for 20s).
  - Sub examples: *Emergency Cost* (`+5` Cost), *Fortress Shield* (allied structures `-65%` damage for 12s), *Jamming Field* (enemy attacks `-30%` for 15s), *Quick Recall* (return lowest-HP ally with 0s repair + `+2` Cost), *Cleanse Pulse* (remove all debuffs + `+0.5 SP`), *Focus Strike* (allies mobility & attack `+15%` for 15s).
- **RUSH-1 (Squad Rush `SQUAD RUSH`):** Available when deck has `>= 3` cards with `SQリンク` (or via default Rush Link gauge in modern rules so every meta deck can practice it). Gauge fills `0..100` over time (`+0.9/s`) and on kills (`+12`), abilities (`+8`), and locks (`+5`).
- **RUSH-2 (Squad Rush Activation):** Once at `100%`, player taps **SQUAD RUSH** (once per match) for **30.0 seconds** of: immediate **+12 Cost**, Cost cap raised to **35**, faster Cost regen (`+1 / 1.7s`), `×2.0` SP regen, team stats `×1.20`, flinch immunity, and access to one high-power **Squad SP (`SQUAD SP`)**.
- **BEAT-1 (Echoes Beat Level `ビートレベル`):** Each SP Special fired raises the side's **Beat Level** by `+1` (max **Level 3**). Each level-up grants **+3 Cost**, **+0.2 SP**, and a **20-second `+10%` team attack/defense aura**.
- **BEAT-2 (Resonance SP `レゾナンスSP`):** At Beat Level 2+, a unit may spend Beat Levels on its next SP for `+25%` (Lv2) or `+45%` (Lv3) bonus Resonance SP damage (resetting Beat Level to 0).

---

## 10. Victory & Tiebreaks (`WIN-*`)
- **WIN-1 (Battleship Destruction):** Destroying the enemy Battleship (`hp <= 0`) wins immediately.
- **WIN-2 (Time-Up Force Gauge):** At `timeRemaining <= 0`, the side with the higher remaining **Force Gauge %** (`(baseL/max)*30 + (baseR/max)*30 + (ship/max)*40`) wins. Equal Force Gauge (within `0.01%`) ends in a **DRAW**.

---

## Rulings Log
- `RULING: FIELD-2-HP | Base HP = 4200, Battleship HP = 5600 | Confirmed 30/30/40 gauge weights; HP values tuned for 180-count match pacing and validated by headless sim.`
- `RULING: RUSH-1-ACCESS | Every deck tracks Squad Rush gauge (1.35× fill rate when 3+ SQ-Link cards are present) | Ensures players can practice the modern Squad Rush cabinet button with any starter/custom deck while rewarding authentic SQ-Link deckbuilding.`
- `RULING: SP-PAUSE | Battlefield simulation pauses during the 1.6s SP Timing Bar duel | Matches real arcade cabinet freeze during SP cinematic & timing bar.`
