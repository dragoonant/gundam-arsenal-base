import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Home } from 'lucide-react';
import { CardArtThumb } from '../components/CardArtThumb';
import { bi, ROLE_META } from '../data/i18n';
import { getMsById } from '../data/mobileSuits';
import { getPilotById } from '../data/pilots';
import { getTacticsById } from '../data/tactics';
import { LanguageMode } from '../types/game';

interface DojoAnatomyLessonProps {
  lang: LanguageMode;
  onComplete: () => void;
  onStartNextDrill: () => void;
  onExit: () => void;
}

const BOARD_ZONES = [
  {
    id: 'bases',
    jp: '左拠点・右拠点 (各30%)',
    en: 'Left & Right Bases (30% each)',
    analogy: 'Think of these like your two outer Towers/Shields in a lane battler.',
    detail:
      'Each Base is worth 30% of your Force Gauge. Destroying an enemy Base expands your legal deployment zone deeper down that lane (from y=48 up to y=68)!',
    color: '#2de2e6',
  },
  {
    id: 'ship',
    jp: '戦艦 (40%・撃沈で即勝利)',
    en: 'Battleship (40% — Sink to Win!)',
    analogy: 'Your Core / Nexus behind both lanes.',
    detail:
      'Worth 40% of your Force Gauge. While both allied Bases stand, the Battleship takes only ×0.25 damage. Sinking the enemy Battleship wins immediately!',
    color: '#ff3b5c',
  },
  {
    id: 'defense_zone',
    jp: '防衛エリア (ダメージ×0.20)',
    en: 'Defense Zone (×0.20 Damage Aura)',
    analogy: 'The glowing emerald bunker around every Base & Battleship.',
    detail:
      'While a green Defense (防衛) unit stands inside the circle, that Base/Ship takes 80% LESS damage (×0.20) — even from SP Specials! Moving or relocating drops the aura instantly.',
    color: '#22e58b',
  },
  {
    id: 'lanes',
    jp: '2レーン＆戦艦前フリーエリア',
    en: '2 Lanes + Shared Battleship Apron',
    analogy: 'Split highway in midfield that opens into a plaza before each Ship.',
    detail:
      'Units cannot cross the center divider in midfield. Only Cost-3 Defender Relocation (拠点移動) or Teleport Strike (強襲) crosses lanes — and crossing breaks enemy locks!',
    color: '#ffb703',
  },
  {
    id: 'gauges',
    jp: 'コスト・SP・SQUAD RUSH・ビートLv',
    en: 'Cost, SP, Squad Rush & Beat Level',
    analogy: 'Your shared Mana bar (Cost 15/25) + Super Meter (SP 0–5) + Overdrive.',
    detail:
      'Deployments AND MS Abilities share Cost (+1 every 2.4s, or 2.0s in Climax Boost). SP fills +1 every 20s for Swipe-Down Specials. Firing SP raises Beat Level (+3 Cost, +0.2 SP, +10% team aura)!',
    color: '#c084fc',
  },
] as const;

export const DojoAnatomyLesson: React.FC<DojoAnatomyLessonProps> = ({
  lang,
  onComplete,
  onStartNextDrill,
  onExit,
}) => {
  const [selectedZone, setSelectedZone] = useState<string>(BOARD_ZONES[0].id);
  const [visited, setVisited] = useState<string[]>([BOARD_ZONES[0].id]);

  const ms = getMsById('ms_strike_freedom')!;
  const pilot = getPilotById('pl_kira_destiny')!;
  const tact = getTacticsById('tact_main_cost_surge')!;

  const pickZone = (id: string) => {
    setSelectedZone(id);
    setVisited((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const activeZone = BOARD_ZONES.find((z) => z.id === selectedZone) ?? BOARD_ZONES[0];

  return (
    <div className="screen-scroll" data-testid="dojo-anatomy-lesson">
      <div style={{ maxWidth: 1120, width: '100%', margin: '0 auto', padding: '16px 16px 32px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#2de2e6', letterSpacing: '0.1em' }}>
              ARCADE DOJO · LESSON 1 (VISUAL PRIMER)
            </div>
            <h1 style={{ margin: '2px 0 0', fontSize: 'clamp(20px, 3vw, 28px)' }}>
              {bi('カード構成＆2レーン戦場ツアー', 'Card Anatomy & 2-Lane Cabinet Tour', lang)}
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="tac-btn" onClick={onExit}>
              <Home size={15} /> {bi('ロビー', 'Lobby', lang)}
            </button>
            <button
              type="button"
              data-testid="finish-anatomy-btn"
              className="tac-btn tac-btn-primary"
              onClick={() => {
                onComplete();
                onStartNextDrill();
              }}
            >
              {bi('実戦ドリル②へ進む', 'Start Drill 2: Sortie & Early Deploy', lang)} <ArrowRight size={15} />
            </button>
          </div>
        </header>

        {/* Part 1: Real Card Anatomy Side-by-Side (MS + Pilot + Tactics) */}
        <section className="tac-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 17, color: '#fde68a' }}>
            1. {bi('3種類のカードの見方（MS・パイロット・作戦）', 'Reading the 3 Card Types (MS + Pilot Pair & Tactics)', lang)}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {/* MS Card Anatomy */}
            <div style={{ background: '#081223', border: '1px solid rgba(45,226,230,0.45)', borderRadius: 8, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#2de2e6' }}>MOBILE SUIT CARD (MS)</div>
              <CardArtThumb kind="ms" id={ms.id} height={105} />
              <strong>{bi(ms.nameJp, ms.nameEn, lang)}</strong>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: '#cfe0f5', lineHeight: 1.45 }}>
                <li><strong>Cost ({ms.cost}):</strong> Added to Pilot Cost for total Sortie Cost.</li>
                <li><strong>Stats (MOB / RNG / MEL / HP):</strong> Combined with Pilot stats.</li>
                <li><strong>Range ({ms.mainWeaponRange}) & Shield:</strong> Ranged kites Melee; Shield boosts Guard (×0.30).</li>
                <li><strong>MS Ability (Swipe UP):</strong> Spends shared Cost ({ms.ability?.cost}) with 30–60s cooldown.</li>
                <li><strong>SP Special (Swipe DOWN):</strong> Spends SP Gauge ({ms.sp.cost}) + opens Timing Bar!</li>
              </ul>
            </div>

            {/* Pilot Card Anatomy */}
            <div style={{ background: '#081223', border: '1px solid rgba(255,183,3,0.45)', borderRadius: 8, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#ffb703' }}>PILOT CARD (PL) — SETS UNIT ROLE!</div>
              <CardArtThumb kind="pilot" id={pilot.id} height={105} />
              <strong>{bi(pilot.nameJp, pilot.nameEn, lang)}</strong>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: '#cfe0f5', lineHeight: 1.45 }}>
                <li><strong style={{ color: ROLE_META.annihilation.color }}>殲滅 Annihilation:</strong> Hunts enemy MS (×2.0 vs Defense).</li>
                <li><strong style={{ color: ROLE_META.suppression.color }}>制圧 Suppression:</strong> Rushes Bases/Ship (×1.7 to structures).</li>
                <li><strong style={{ color: ROLE_META.defense.color }}>防衛 Defense:</strong> Guards Base (×0.20 aura, ×2.0 vs Suppression, Cost-3 Relocate).</li>
                <li><strong>PL Skill:</strong> Triggers automatically on deploy, lock, kill, SP, or low HP.</li>
                <li><strong>Link Tags:</strong> Match 2–3 cards in your 10-card deck for free +10–20% buffs!</li>
              </ul>
            </div>

            {/* Tactics Card Anatomy */}
            <div style={{ background: '#081223', border: '1px solid rgba(181,107,255,0.45)', borderRadius: 8, padding: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#c084fc' }}>TACTICS CARDS (作戦カード) — DIGITAL, FREE!</div>
              <CardArtThumb kind="tactics" id={tact.id} height={105} />
              <strong>{bi(tact.nameJp, tact.nameEn, lang)}</strong>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: '#cfe0f5', lineHeight: 1.45 }}>
                <li><strong>1 Main + 1 Sub per Deck:</strong> Activated anytime for <strong>0 Cost</strong>, once per match each.</li>
                <li><strong>Clutch Swings:</strong> Instant +5/+6 Cost bursts, -25s Emergency Overhaul repair cuts, -65% Fortress Barrier, or team heal + SP!</li>
                <li><strong>Cabinet Gestures Summary:</strong> Drag card onto map to Sortie · Swipe UP = MS Ability · Swipe DOWN = SP · Swipe SIDEWAYS = Defender Relocate.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Part 2: Interactive 2-Lane Battlefield & Cabinet Zone Tour */}
        <section className="tac-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 17, color: '#2de2e6' }}>
              2. {bi('インタラクティブ戦場ツアー（各エリアをクリック）', 'Interactive 2-Lane Battlefield Tour (Click each zone)', lang)}
            </h2>
            <span className="mono" style={{ fontSize: 12, color: '#22e58b' }}>
              Explored {visited.length}/{BOARD_ZONES.length}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {BOARD_ZONES.map((z) => {
              const active = z.id === selectedZone;
              const seen = visited.includes(z.id);
              return (
                <button
                  key={z.id}
                  type="button"
                  className={active ? 'tac-btn tac-btn-primary' : 'tac-btn'}
                  onClick={() => pickZone(z.id)}
                  style={{ borderColor: active ? undefined : z.color }}
                >
                  {seen && <CheckCircle2 size={14} />}
                  {bi(z.jp, z.en, lang)}
                </button>
              );
            })}
          </div>

          <div
            style={{
              background: '#071020',
              border: `1.5px solid ${activeZone.color}`,
              borderRadius: 10,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <strong style={{ fontSize: 17, color: activeZone.color }}>
              {bi(activeZone.jp, activeZone.en, lang)}
            </strong>
            <div style={{ fontSize: 13, color: '#fde68a', fontWeight: 700 }}>
              Plain-English Analogy: {activeZone.analogy}
            </div>
            <div style={{ fontSize: 13.5, color: '#dce8f8', lineHeight: 1.5 }}>{activeZone.detail}</div>
          </div>
        </section>
      </div>
    </div>
  );
};
