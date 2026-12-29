import React, { useMemo, useState } from 'react';
import { Check, Home, RotateCcw, Save, Sparkles } from 'lucide-react';
import { CardArtThumb } from '../components/CardArtThumb';
import { useCardInspectHandlers, ZoomTarget } from '../components/CardZoom';
import { getRoleRatio, META_DECKS, validateDeck } from '../data/decks';
import { bi, ROLE_META } from '../data/i18n';
import { computeActiveLinks, getLinkById } from '../data/links';
import { getMsById, MOBILE_SUITS } from '../data/mobileSuits';
import { getPilotById, PILOTS } from '../data/pilots';
import { getTacticsById, TACTICS_CARDS } from '../data/tactics';
import { DeckConfig, LanguageMode, RoleType } from '../types/game';

interface DeckBuilderScreenProps {
  initialDeck: DeckConfig;
  lang: LanguageMode;
  onSaveDeck: (deck: DeckConfig) => void;
  onShowZoom: (t: ZoomTarget) => void;
  onHideZoom: () => void;
  onExit: () => void;
}

const GridCardButton: React.FC<{
  kind: 'ms' | 'pilot' | 'tactics';
  id: string;
  cardLabel: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  onShowZoom: (t: ZoomTarget) => void;
  onHideZoom: () => void;
}> = ({ kind, id, cardLabel, subtitle, badge, badgeColor, selected, disabled, onSelect, onShowZoom, onHideZoom }) => {
  const inspect = useCardInspectHandlers(
    (rect) =>
      kind === 'ms'
        ? { kind: 'ms', msId: id, anchorRect: rect }
        : kind === 'pilot'
        ? { kind: 'pilot', pilotId: id, anchorRect: rect }
        : { kind: 'tactics', tacticsId: id, anchorRect: rect },
    onShowZoom,
    onHideZoom
  );

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      onPointerEnter={inspect.onPointerEnter}
      onPointerLeave={inspect.onPointerLeave}
      onPointerDown={inspect.onPointerDown}
      onPointerMove={inspect.onPointerMove}
      onPointerUp={inspect.onPointerUp}
      onPointerCancel={inspect.onPointerCancel}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        padding: 6,
        borderRadius: 8,
        background: selected ? 'rgba(45, 226, 230, 0.16)' : '#0a1527',
        border: selected ? '2px solid #2de2e6' : '1px solid rgba(148,163,184,0.22)',
        color: '#f1f5f9',
        textAlign: 'left',
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <CardArtThumb kind={kind} id={id} height={74} compact />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
        <span style={{ fontSize: 11, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {cardLabel}
        </span>
        <span className="mono" style={{ fontSize: 10, fontWeight: 800, color: badgeColor, flexShrink: 0 }}>
          {badge}
        </span>
      </div>
      <div style={{ fontSize: 10, color: '#8aa5c9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {subtitle}
      </div>
    </button>
  );
};

export const DeckBuilderScreen: React.FC<DeckBuilderScreenProps> = ({
  initialDeck,
  lang,
  onSaveDeck,
  onShowZoom,
  onHideZoom,
  onExit,
}) => {
  const [deck, setDeck] = useState<DeckConfig>(() => JSON.parse(JSON.stringify(initialDeck)));
  const [activeSlot, setActiveSlot] = useState<number>(0);
  const [pickerTab, setPickerTab] = useState<'ms' | 'pilot' | 'tactics'>('ms');
  const [roleFilter, setRoleFilter] = useState<RoleType | 'all'>('all');
  const [pendingPick, setPendingPick] = useState<{ kind: 'ms' | 'pilot' | 'tactics'; id: string } | null>(null);

  const activeLinks = useMemo(() => computeActiveLinks(deck), [deck]);
  const ratio = useMemo(() => getRoleRatio(deck), [deck]);
  const validation = useMemo(() => validateDeck(deck), [deck]);

  // Detect active Partner / Unite SP pairs in deck
  const partnerPairs = useMemo(() => {
    const ids = new Set(deck.units.map((u) => u.msId));
    const pairs: string[] = [];
    for (const u of deck.units) {
      const ms = getMsById(u.msId);
      if (ms?.sp.partnerMsId && ids.has(ms.sp.partnerMsId)) {
        const key = ms.sp.partnerSpNameEn ?? ms.nameEn;
        if (!pairs.includes(key)) pairs.push(key);
      }
    }
    return pairs;
  }, [deck]);

  const confirmPendingPick = () => {
    if (!pendingPick) return;
    setDeck((prev) => {
      const next: DeckConfig = JSON.parse(JSON.stringify(prev));
      if (pendingPick.kind === 'ms') {
        next.units[activeSlot].msId = pendingPick.id;
      } else if (pendingPick.kind === 'pilot') {
        next.units[activeSlot].pilotId = pendingPick.id;
      } else {
        const t = getTacticsById(pendingPick.id);
        if (t?.slot === 'main') next.mainTacticsId = t.id;
        else if (t?.slot === 'sub') next.subTacticsId = t.id;
      }
      next.archetypeTag = `${getRoleRatio(next).shorthand} Custom`;
      return next;
    });
    setPendingPick(null);
  };

  const usedMsIds = new Set(deck.units.map((u, i) => (i === activeSlot ? '' : u.msId)));
  const usedPilotIds = new Set(deck.units.map((u, i) => (i === activeSlot ? '' : u.pilotId)));

  const pendingName =
    pendingPick?.kind === 'ms'
      ? getMsById(pendingPick.id)?.nameEn
      : pendingPick?.kind === 'pilot'
      ? getPilotById(pendingPick.id)?.nameEn
      : pendingPick?.kind === 'tactics'
      ? getTacticsById(pendingPick.id)?.nameEn
      : '';

  return (
    <div className="screen-scroll" data-testid="deck-builder-screen">
      <div style={{ maxWidth: 1240, width: '100%', margin: '0 auto', padding: '14px 16px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Header */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#2de2e6', letterSpacing: '0.1em' }}>
              DECK BUILDER & LINK SIMULATOR (5 MS + 5 PL + 2 TACTICS)
            </div>
            <h1 style={{ margin: 0, fontSize: 'clamp(20px, 3vw, 26px)' }}>
              {bi('デッキ編成＆リンク計算機', 'Deck Builder & Link Telemetry', lang)}
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="tac-btn"
              onClick={() => setDeck(JSON.parse(JSON.stringify(META_DECKS[0])))}
            >
              <RotateCcw size={14} /> Reset to Meta
            </button>
            <button
              type="button"
              data-testid="save-deck-btn"
              disabled={!validation.valid}
              className="tac-btn tac-btn-primary"
              onClick={() => {
                onSaveDeck({ ...deck, id: deck.id.startsWith('custom_') ? deck.id : `custom_${Date.now()}` });
                onExit();
              }}
            >
              <Save size={14} /> {bi('このデッキを使う', 'Save & Equip Deck', lang)}
            </button>
            <button type="button" className="tac-btn" onClick={onExit}>
              <Home size={14} /> {bi('戻る', 'Back', lang)}
            </button>
          </div>
        </header>

        {/* Current 5-Bay Deck Slots + Live Telemetry */}
        <section className="tac-panel" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <input
                type="text"
                value={deck.nameEn}
                onChange={(e) => setDeck((d) => ({ ...d, nameEn: e.target.value, nameJp: e.target.value }))}
                aria-label="Deck Name"
                style={{
                  background: '#071020',
                  border: '1px solid rgba(45,226,230,0.45)',
                  borderRadius: 6,
                  padding: '5px 10px',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: 14,
                  minWidth: 210,
                }}
              />
              <span className="mono" style={{ fontSize: 12.5, fontWeight: 800, color: '#fde68a' }}>
                ROLE RATIO: {ratio.shorthand} (殲{ratio.annihilation} / 制{ratio.suppression} / 防{ratio.defense})
              </span>
              {partnerPairs.length > 0 && (
                <span style={{ fontSize: 11.5, fontWeight: 800, color: '#f472b6' }}>
                  <Sparkles size={13} style={{ verticalAlign: 'middle' }} /> UNITE SP: {partnerPairs.join(', ')}
                </span>
              )}
            </div>
            <div style={{ fontSize: 11.5, color: validation.valid ? '#22e58b' : '#ff3b5c', fontWeight: 700 }}>
              {validation.valid ? '✓ Legal 10-Card + 2-Tactics Deck' : validation.errors[0]}
            </div>
          </div>

          {/* 5 Unit Slots */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8 }}>
            {deck.units.map((slot, idx) => {
              const ms = getMsById(slot.msId);
              const pl = getPilotById(slot.pilotId);
              const isSel = activeSlot === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSlot(idx)}
                  style={{
                    padding: 8,
                    borderRadius: 8,
                    background: isSel ? 'rgba(45, 226, 230, 0.14)' : '#081223',
                    border: isSel ? '2px solid #2de2e6' : '1px solid rgba(148,163,184,0.22)',
                    color: '#f1f5f9',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 5,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontWeight: 800 }}>
                    <span style={{ color: '#2de2e6' }}>BAY {idx + 1}</span>
                    {pl && (
                      <span style={{ color: ROLE_META[pl.role].color }}>
                        {ROLE_META[pl.role].jp} {ROLE_META[pl.role].en.slice(0, 3).toUpperCase()}
                      </span>
                    )}
                    <span className="mono" style={{ color: '#ffb703' }}>
                      C{(ms?.cost ?? 0) + (pl?.cost ?? 0)}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                    <CardArtThumb kind="ms" id={slot.msId} height={54} compact />
                    <CardArtThumb kind="pilot" id={slot.pilotId} height={54} compact />
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {ms?.nameEn}
                  </div>
                  <div style={{ fontSize: 10, color: '#8aa5c9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {pl?.nameEn}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Link Abilities Strip */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: '#ffb703' }}>
              {bi('発動リンク', 'ACTIVE LINKS', lang)} ({activeLinks.length}):
            </span>
            {activeLinks.map((al) => {
              const def = getLinkById(al.linkId);
              if (!def) return null;
              return (
                <span
                  key={al.linkId}
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: def.category === 'squad' ? 'rgba(181,107,255,0.22)' : 'rgba(255,183,3,0.16)',
                    border: `1px solid ${def.category === 'squad' ? '#c084fc' : '#ffb703'}`,
                    color: '#f8fafc',
                  }}
                >
                  {bi(def.nameJp, def.nameEn, lang)} ({al.count})
                </span>
              );
            })}
          </div>
        </section>

        {/* Visual Card-Grid Picker with Named Confirm Button (Rule 33) */}
        <section className="tac-panel" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={pickerTab === 'ms' ? 'tac-btn tac-btn-primary' : 'tac-btn'}
                onClick={() => {
                  setPickerTab('ms');
                  setPendingPick(null);
                }}
              >
                Mobile Suits ({MOBILE_SUITS.length}) — Bay {activeSlot + 1}
              </button>
              <button
                type="button"
                className={pickerTab === 'pilot' ? 'tac-btn tac-btn-primary' : 'tac-btn'}
                onClick={() => {
                  setPickerTab('pilot');
                  setPendingPick(null);
                }}
              >
                Pilots ({PILOTS.length}) — Bay {activeSlot + 1}
              </button>
              <button
                type="button"
                className={pickerTab === 'tactics' ? 'tac-btn tac-btn-primary' : 'tac-btn'}
                onClick={() => {
                  setPickerTab('tactics');
                  setPendingPick(null);
                }}
              >
                Tactics Cards ({TACTICS_CARDS.length})
              </button>
            </div>

            {pickerTab === 'pilot' && (
              <div style={{ display: 'flex', gap: 4 }}>
                {(['all', 'annihilation', 'suppression', 'defense'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={roleFilter === r ? 'tac-btn tac-btn-amber' : 'tac-btn'}
                    style={{ minHeight: 28, padding: '2px 8px', fontSize: 11 }}
                    onClick={() => setRoleFilter(r)}
                  >
                    {r === 'all' ? 'All Roles' : bi(ROLE_META[r].jp, ROLE_META[r].en, lang)}
                  </button>
                ))}
              </div>
            )}

            {pendingPick && (
              <button
                type="button"
                data-testid="confirm-card-pick-btn"
                className="tac-btn tac-btn-primary"
                onClick={confirmPendingPick}
              >
                <Check size={14} /> Assign {pendingName} to {pendingPick.kind === 'tactics' ? 'Tactics' : `Bay ${activeSlot + 1}`}
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
            {pickerTab === 'ms' &&
              MOBILE_SUITS.map((ms) => (
                <GridCardButton
                  key={ms.id}
                  kind="ms"
                  id={ms.id}
                  cardLabel={lang === 'jp' ? ms.nameJp : ms.nameEn}
                  subtitle={`${ms.seriesEn} · SP ${ms.sp.power}`}
                  badge={`C${ms.cost}`}
                  badgeColor="#ffb703"
                  selected={pendingPick?.id === ms.id || deck.units[activeSlot].msId === ms.id}
                  disabled={usedMsIds.has(ms.id)}
                  onSelect={() => setPendingPick({ kind: 'ms', id: ms.id })}
                  onShowZoom={onShowZoom}
                  onHideZoom={onHideZoom}
                />
              ))}

            {pickerTab === 'pilot' &&
              PILOTS.filter((p) => roleFilter === 'all' || p.role === roleFilter).map((p) => (
                <GridCardButton
                  key={p.id}
                  kind="pilot"
                  id={p.id}
                  cardLabel={lang === 'jp' ? p.nameJp : p.nameEn}
                  subtitle={`${ROLE_META[p.role].jp} ${ROLE_META[p.role].en} · ${p.seriesEn}`}
                  badge={`C${p.cost}`}
                  badgeColor={ROLE_META[p.role].color}
                  selected={pendingPick?.id === p.id || deck.units[activeSlot].pilotId === p.id}
                  disabled={usedPilotIds.has(p.id)}
                  onSelect={() => setPendingPick({ kind: 'pilot', id: p.id })}
                  onShowZoom={onShowZoom}
                  onHideZoom={onHideZoom}
                />
              ))}

            {pickerTab === 'tactics' &&
              TACTICS_CARDS.map((t) => (
                <GridCardButton
                  key={t.id}
                  kind="tactics"
                  id={t.id}
                  cardLabel={lang === 'jp' ? t.nameJp : t.nameEn}
                  subtitle={t.descEn}
                  badge={t.slot.toUpperCase()}
                  badgeColor={t.accentColor}
                  selected={
                    pendingPick?.id === t.id ||
                    deck.mainTacticsId === t.id ||
                    deck.subTacticsId === t.id
                  }
                  onSelect={() => setPendingPick({ kind: 'tactics', id: t.id })}
                  onShowZoom={onShowZoom}
                  onHideZoom={onHideZoom}
                />
              ))}
          </div>
        </section>
      </div>
    </div>
  );
};
