import React, { useEffect } from 'react';
import { bi, CABINET_LABELS } from '../data/i18n';
import { getMsById } from '../data/mobileSuits';
import { getPilotById } from '../data/pilots';
import { GameState, LanguageMode } from '../types/game';
import { CardArtThumb } from './CardArtThumb';

interface SpTimingOverlayProps {
  state: GameState;
  lang: LanguageMode;
  onLockTiming: () => void;
}

export const SpTimingOverlay: React.FC<SpTimingOverlayProps> = ({ state, lang, onLockTiming }) => {
  const duel = state.spDuel;
  const active = Boolean(duel?.active);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        onLockTiming();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onLockTiming]);

  if (!duel || !duel.active) return null;

  const caster = state.units.find((u) => u.uid === duel.casterUid);
  const ms = caster ? getMsById(caster.msId) : undefined;
  const pilot = caster ? getPilotById(caster.pilotId) : undefined;
  const playerIsAttacker = duel.casterSide === 'player';
  const playerLocked = playerIsAttacker ? duel.attackerLocked : duel.defenderLocked;
  const playerGrade = playerIsAttacker ? duel.attackerGrade : duel.defenderGrade;

  return (
    <div
      data-testid="sp-timing-overlay"
      onPointerDown={() => {
        if (!playerLocked) onLockTiming();
      }}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 60,
        background: 'radial-gradient(circle at center, rgba(18, 12, 36, 0.88) 0%, rgba(5, 8, 18, 0.94) 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        gap: 14,
        cursor: 'pointer',
      }}
    >
      {/* Dramatic Cut-In Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, maxWidth: 520, width: '100%' }}>
        {ms && (
          <div style={{ width: 84, flexShrink: 0 }}>
            <CardArtThumb kind="ms" id={ms.id} height={84} compact />
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: playerIsAttacker ? '#c084fc' : '#ff3b5c', letterSpacing: '0.1em' }}>
            {duel.isSquadSp
              ? 'SQUAD SP SPECIAL!!'
              : duel.isPartnerSp
              ? bi('連携戦術技 UNITE SP!!', 'UNITE SP SPECIAL!!', lang)
              : duel.resonanceLevel >= 2
              ? `RESONANCE SP Lv.${duel.resonanceLevel}!!`
              : bi(CABINET_LABELS.spAttack.jp, CABINET_LABELS.spAttack.en, lang)}
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#ffffff', lineHeight: 1.15 }}>
            {bi(duel.spNameJp, duel.spNameEn, lang)}
          </div>
          <div style={{ fontSize: 12, color: '#a8c2e0', marginTop: 2 }}>
            {ms ? bi(ms.nameJp, ms.nameEn, lang) : ''} {pilot ? `· ${bi(pilot.nameJp, pilot.nameEn, lang)}` : ''} · PWR {duel.power}
          </div>
        </div>
      </div>

      {/* Role Banner (ATTACK BOOST vs DEFENSE GUARD) */}
      <div
        style={{
          padding: '4px 16px',
          borderRadius: 999,
          background: playerIsAttacker ? 'rgba(181, 107, 255, 0.25)' : 'rgba(34, 229, 139, 0.22)',
          border: `1.5px solid ${playerIsAttacker ? '#c084fc' : '#22e58b'}`,
          color: playerIsAttacker ? '#e9d5ff' : '#86efac',
          fontWeight: 800,
          fontSize: 14,
          letterSpacing: '0.08em',
        }}
      >
        {playerIsAttacker
          ? bi(CABINET_LABELS.attackBoost.jp, 'ATTACK BOOST (PERFECT ×1.30)', lang)
          : bi(CABINET_LABELS.defenseGuard.jp, 'DEFENSE GUARD (PERFECT ×0.70)', lang)}
      </div>

      {/* Oscillating Arcade Timing Gauge */}
      <div
        style={{
          position: 'relative',
          width: 'min(440px, 92%)',
          height: 36,
          borderRadius: 18,
          background: '#0a1426',
          border: '2px solid rgba(56, 226, 255, 0.6)',
          overflow: 'hidden',
          boxShadow: '0 0 24px rgba(45, 226, 230, 0.28)',
        }}
      >
        {/* GOOD Zone (26%..74%) */}
        <div
          style={{
            position: 'absolute',
            left: '26%',
            width: '48%',
            top: 0,
            bottom: 0,
            background: 'rgba(45, 226, 230, 0.26)',
          }}
        />
        {/* PERFECT Center Gold Zone (39%..61%) */}
        <div
          style={{
            position: 'absolute',
            left: '39%',
            width: '22%',
            top: 0,
            bottom: 0,
            background: 'linear-gradient(90deg, rgba(255,183,3,0.45), rgba(255,214,10,0.85), rgba(255,183,3,0.45))',
            borderLeft: '2px solid #fde047',
            borderRight: '2px solid #fde047',
          }}
        />
        {/* Moving Cursor */}
        <div
          style={{
            position: 'absolute',
            left: `${duel.cursorPos * 100}%`,
            top: -2,
            bottom: -2,
            width: 8,
            transform: 'translateX(-50%)',
            background: '#ffffff',
            boxShadow: '0 0 14px #ffffff, 0 0 24px #38e2ff',
            borderRadius: 4,
          }}
        />
      </div>

      <button
        type="button"
        data-testid="sp-lock-btn"
        className={playerIsAttacker ? 'tac-btn tac-btn-violet' : 'tac-btn tac-btn-primary'}
        style={{ minWidth: 220, minHeight: 48, fontSize: 16 }}
        disabled={playerLocked}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          if (!playerLocked) onLockTiming();
        }}
      >
        {playerLocked
          ? `LOCKED: ${playerGrade.toUpperCase()}!`
          : bi('タップ / SPACE でロック！', 'TAP OR PRESS SPACE TO LOCK!', lang)}
      </button>
    </div>
  );
};
