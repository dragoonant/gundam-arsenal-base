import React, { useRef, useState } from 'react';
import { bi, CABINET_LABELS, ROLE_META } from '../data/i18n';
import { getMsById } from '../data/mobileSuits';
import { getPilotById } from '../data/pilots';
import { getTacticsById } from '../data/tactics';
import {
  canActivateSquadRush,
  canRelocateDefender,
  canUseAbility,
  canUsePartnerSp,
  canUseSp,
  canUseTactics,
} from '../engine/query';
import { GameState, LanguageMode, StructureKind, TacticsSlot, UnitState } from '../types/game';
import { CardArtThumb } from './CardArtThumb';
import { useCardInspectHandlers, ZoomTarget } from './CardZoom';

interface VirtualCardReaderProps {
  state: GameState;
  lang: LanguageMode;
  selectedSlot: number | null;
  onSelectSlot: (slotIndex: number) => void;
  onStartDeployDrag: (slotIndex: number, clientX: number, clientY: number) => void;
  onUseAbility: (slotIndex: number) => void;
  onUseSp: (slotIndex: number, opts?: { usePartner?: boolean; useResonance?: boolean; useSquadSp?: boolean }) => void;
  onRelocateDefender: (slotIndex: number, target: StructureKind) => void;
  onUseTactics: (slot: TacticsSlot) => void;
  onActivateSquadRush: () => void;
  onShowZoom: (t: ZoomTarget) => void;
  onHideZoom: () => void;
}

const ReaderSlotCard: React.FC<{
  state: GameState;
  unit: UnitState;
  lang: LanguageMode;
  selected: boolean;
  onSelect: () => void;
  onStartDeployDrag: (clientX: number, clientY: number) => void;
  onUseAbility: () => void;
  onUseSp: (opts?: { usePartner?: boolean; useResonance?: boolean; useSquadSp?: boolean }) => void;
  onRelocate: (kind: StructureKind) => void;
  onShowZoom: (t: ZoomTarget) => void;
  onHideZoom: () => void;
}> = ({
  state,
  unit,
  lang,
  selected,
  onSelect,
  onStartDeployDrag,
  onUseAbility,
  onUseSp,
  onRelocate,
  onShowZoom,
  onHideZoom,
}) => {
  const ms = getMsById(unit.msId);
  const pilot = getPilotById(unit.pilotId);
  const role = ROLE_META[unit.role];
  const [relocateMenu, setRelocateMenu] = useState(false);

  const swipeStart = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const inspect = useCardInspectHandlers(
    (rect) => ({ kind: 'pair', msId: unit.msId, pilotId: unit.pilotId, anchorRect: rect }),
    onShowZoom,
    onHideZoom
  );

  const abilOk = canUseAbility(state, 'player', unit.slotIndex).ok;
  const spOk = canUseSp(state, 'player', unit.slotIndex).ok;
  const partnerReady = canUsePartnerSp(state, unit) && canUseSp(state, 'player', unit.slotIndex, { usePartner: true }).ok;
  const squadSpReady =
    state.sides.player.squadRushActiveRemaining > 0 &&
    state.sides.player.squadSpAvailable &&
    canUseSp(state, 'player', unit.slotIndex, { useSquadSp: true }).ok;
  const resReady =
    state.sides.player.beatLevel >= 2 &&
    canUseSp(state, 'player', unit.slotIndex, { useResonance: true }).ok;
  const affordable = state.sides.player.cost >= unit.deployCost;

  const handlePointerDown = (e: React.PointerEvent) => {
    inspect.onPointerDown(e);
    onSelect();
    swipeStart.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    inspect.onPointerMove(e);
    if (!swipeStart.current || swipeStart.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - swipeStart.current.x;
    const dy = e.clientY - swipeStart.current.y;
    const threshold = e.pointerType === 'mouse' ? 8 : 12;

    if (unit.status === 'ready' && Math.hypot(dx, dy) >= threshold) {
      swipeStart.current = null;
      onHideZoom();
      onStartDeployDrag(e.clientX, e.clientY);
    } else if (unit.status === 'active' && Math.hypot(dx, dy) >= 28) {
      swipeStart.current = null;
      onHideZoom();
      // Authentic Bandai Arcade Swipe Gestures: UP = Ability, DOWN = SP, SIDEWAYS = Defender Relocate
      if (Math.abs(dy) > Math.abs(dx)) {
        if (dy < 0 && abilOk) onUseAbility();
        else if (dy > 0 && spOk) onUseSp({ useSquadSp: squadSpReady, usePartner: partnerReady, useResonance: resReady });
      } else if (unit.role === 'defense') {
        const target: StructureKind = dx < 0 ? 'base_left' : 'base_right';
        if (canRelocateDefender(state, 'player', unit.slotIndex, target).ok) {
          onRelocate(target);
        } else {
          setRelocateMenu((v) => !v);
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    inspect.onPointerUp(e);
    swipeStart.current = null;
  };

  const ledColor =
    unit.status === 'repairing'
      ? '#ff3b5c'
      : unit.status === 'active'
      ? '#22e58b'
      : affordable
      ? '#2de2e6'
      : '#ffb703';

  return (
    <div
      data-testid={`reader-slot-${unit.slotIndex}`}
      className={`reader-slot-card ${selected ? 'is-selected' : ''} ${
        unit.status === 'active' ? 'is-active' : ''
      } ${unit.status === 'repairing' ? 'is-repairing' : ''}`}
      onPointerEnter={inspect.onPointerEnter}
      onPointerLeave={inspect.onPointerLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        inspect.onPointerCancel();
        swipeStart.current = null;
      }}
    >
      {/* Top Scanner Bay LED + Cost + Role */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 3 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 3,
            fontSize: 10,
            fontWeight: 800,
            color: role.color,
            background: role.bg,
            border: `1px solid ${role.border}`,
            borderRadius: 4,
            padding: '0 4px',
          }}
        >
          {role.shortJp}
          <span className="hide-xs">{role.en.slice(0, 3).toUpperCase()}</span>
        </span>
        <span
          className="mono"
          style={{
            fontSize: 10.5,
            fontWeight: 800,
            color: affordable || unit.status === 'active' ? '#fde68a' : '#94a3b8',
          }}
        >
          C{unit.deployCost}
        </span>
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: ledColor,
            boxShadow: `0 0 8px ${ledColor}`,
          }}
        />
      </div>

      {/* Card Art */}
      <div style={{ position: 'relative' }}>
        <CardArtThumb kind="ms" id={unit.msId} height={52} compact />
        {unit.status === 'repairing' && (
          <div
            className="mono"
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(8, 12, 22, 0.78)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ff6b6b',
              fontSize: 13,
              fontWeight: 800,
              borderRadius: 6,
            }}
          >
            <span>{Math.ceil(unit.repairRemaining)}s</span>
            <span style={{ fontSize: 8.5 }}>{bi('修理', 'REPAIR', lang)}</span>
          </div>
        )}
      </div>

      {/* MS & Pilot short names */}
      <div style={{ fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#f1f5f9' }}>
        {lang === 'jp' ? ms?.nameJp : ms?.nameEn.replace(/^Gundam\s+/i, '')}
      </div>
      <div style={{ fontSize: 9.5, color: '#8aa5c9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: -2 }}>
        {lang === 'jp' ? pilot?.nameJp : pilot?.nameEn}
      </div>

      {/* Active HP bar or Ready Sortie hint */}
      {unit.status === 'active' ? (
        <>
          <div style={{ height: 4, borderRadius: 2, background: '#050b16', overflow: 'hidden' }}>
            <div
              style={{
                width: `${Math.max(0, (unit.hp / unit.maxHp) * 100)}%`,
                height: '100%',
                background: unit.hp / unit.maxHp > 0.35 ? '#22e58b' : '#ff3b5c',
              }}
            />
          </div>
          {/* Quick Action Buttons (also triggered by Cabinet Swipe UP / DOWN / SIDEWAYS) */}
          <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            {ms?.ability && !ms.ability.autoOnDeploy && (
              <button
                type="button"
                data-testid={`abil-btn-${unit.slotIndex}`}
                className="tac-btn"
                disabled={!abilOk}
                onClick={(e) => {
                  e.stopPropagation();
                  onUseAbility();
                }}
                style={{
                  flex: 1,
                  minHeight: 24,
                  padding: '2px 4px',
                  fontSize: 9.5,
                  borderColor: abilOk ? '#2de2e6' : undefined,
                  color: abilOk ? '#67e8f9' : undefined,
                }}
              >
                {unit.abilityCooldown > 0
                  ? `${Math.ceil(unit.abilityCooldown)}s`
                  : `↑ ${lang === 'jp' ? 'アビ' : 'AB'}(${ms.ability.cost})`}
              </button>
            )}
            <button
              type="button"
              data-testid={`sp-btn-${unit.slotIndex}`}
              className={spOk ? 'tac-btn tac-btn-violet' : 'tac-btn'}
              disabled={!spOk}
              onClick={(e) => {
                e.stopPropagation();
                onUseSp({ useSquadSp: squadSpReady, usePartner: partnerReady, useResonance: resReady });
              }}
              style={{ flex: 1, minHeight: 24, padding: '2px 4px', fontSize: 9.5 }}
            >
              {squadSpReady ? '↓ SQ-SP' : partnerReady ? '↓ UNITE' : resReady ? '↓ RES-SP' : `↓ SP`}
            </button>
            {unit.role === 'defense' && (
              <button
                type="button"
                data-testid={`relocate-btn-${unit.slotIndex}`}
                className="tac-btn"
                disabled={state.sides.player.cost < 3}
                onClick={(e) => {
                  e.stopPropagation();
                  setRelocateMenu((v) => !v);
                }}
                style={{
                  width: '100%',
                  minHeight: 22,
                  padding: '1px 4px',
                  fontSize: 9.5,
                  borderColor: '#22e58b',
                  color: '#86efac',
                }}
              >
                ↔ {bi(CABINET_LABELS.relocate.jp, 'MOVE (3)', lang)}
              </button>
            )}
          </div>
          {relocateMenu && unit.role === 'defense' && (
            <div style={{ display: 'flex', gap: 2 }}>
              {(['base_left', 'ship', 'base_right'] as StructureKind[]).map((k) => {
                const ok = canRelocateDefender(state, 'player', unit.slotIndex, k).ok;
                return (
                  <button
                    key={k}
                    type="button"
                    data-testid={`relocate-${unit.slotIndex}-${k}`}
                    disabled={!ok}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRelocateMenu(false);
                      onRelocate(k);
                    }}
                    className="tac-btn"
                    style={{ flex: 1, minHeight: 22, padding: '1px 2px', fontSize: 9 }}
                  >
                    {k === 'base_left' ? 'L' : k === 'base_right' ? 'R' : 'SHIP'}
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : unit.status === 'ready' ? (
        <div
          style={{
            fontSize: 9.5,
            fontWeight: 700,
            textAlign: 'center',
            padding: '2px 4px',
            borderRadius: 4,
            background: affordable ? 'rgba(45, 226, 230, 0.14)' : 'rgba(148, 163, 184, 0.08)',
            color: affordable ? '#67e8f9' : '#64748b',
          }}
        >
          {affordable ? bi('ドラッグで出撃', 'DRAG TO SORTIE', lang) : `${bi('コスト待ち', 'WAIT COST', lang)}`}
        </div>
      ) : null}
    </div>
  );
};

const TacticsActionButton: React.FC<{
  slot: TacticsSlot;
  tacticsId: string;
  label: string;
  accentColor: string;
  used: boolean;
  canUse: boolean;
  onActivate: () => void;
  onShowZoom: (t: ZoomTarget) => void;
  onHideZoom: () => void;
}> = ({ slot, tacticsId, label, accentColor, used, canUse, onActivate, onShowZoom, onHideZoom }) => {
  const inspect = useCardInspectHandlers(
    (rect) => ({ kind: 'tactics', tacticsId, anchorRect: rect }),
    onShowZoom,
    onHideZoom
  );
  return (
    <button
      type="button"
      data-testid={`tactics-${slot}-btn`}
      disabled={!canUse}
      onClick={onActivate}
      {...inspect}
      className="tac-btn"
      style={{
        minHeight: 30,
        padding: '3px 8px',
        fontSize: 10.5,
        borderColor: used ? undefined : accentColor,
      }}
    >
      {label}
    </button>
  );
};

export const VirtualCardReader: React.FC<VirtualCardReaderProps> = ({
  state,
  lang,
  selectedSlot,
  onSelectSlot,
  onStartDeployDrag,
  onUseAbility,
  onUseSp,
  onRelocateDefender,
  onUseTactics,
  onActivateSquadRush,
  onShowZoom,
  onHideZoom,
}) => {
  const playerUnits = state.units.filter((u) => u.side === 'player').sort((a, b) => a.slotIndex - b.slotIndex);
  const ps = state.sides.player;
  const mainTact = getTacticsById(ps.mainTacticsId);
  const subTact = getTacticsById(ps.subTacticsId);
  const rushReady = canActivateSquadRush(state, 'player').ok;

  return (
    <div className="tac-panel" style={{ padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 6 }}>
      {/* Top Economy & Cabinet Action Strip: Cost, SP, Beat Level, Squad Rush, Main/Sub Tactics */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {/* Deploy Cost Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 130, flex: '1 1 150px' }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: '#ffb703', whiteSpace: 'nowrap' }}>
            {bi(CABINET_LABELS.cost.jp, CABINET_LABELS.cost.en, lang)}
          </span>
          <div style={{ flex: 1, height: 12, borderRadius: 6, background: '#050b16', border: '1px solid rgba(255,183,3,0.45)', overflow: 'hidden', position: 'relative' }}>
            <div
              style={{
                width: `${(ps.cost / ps.maxCost) * 100}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #f59e0b, #fde047)',
                transition: 'width 0.1s linear',
              }}
            />
          </div>
          <span className="mono" data-testid="player-cost-readout" style={{ fontSize: 13, fontWeight: 800, color: '#fde68a', minWidth: 46 }}>
            {Math.floor(ps.cost)}/{ps.maxCost}
          </span>
        </div>

        {/* 5-Segment SP Gauge + Beat Level */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ fontSize: 11, fontWeight: 800, color: '#c084fc' }}>SP</span>
          <div style={{ display: 'flex', gap: 2 }}>
            {[0, 1, 2, 3, 4].map((seg) => {
              const fill = Math.max(0, Math.min(1, ps.sp - seg));
              return (
                <div
                  key={seg}
                  style={{
                    width: 18,
                    height: 11,
                    borderRadius: 3,
                    background: '#081120',
                    border: '1px solid rgba(192,132,252,0.5)',
                    overflow: 'hidden',
                  }}
                >
                  <div style={{ width: `${fill * 100}%`, height: '100%', background: fill >= 1 ? '#c084fc' : '#7c3aed' }} />
                </div>
              );
            })}
          </div>
          <span
            className="mono"
            style={{
              fontSize: 10.5,
              fontWeight: 800,
              padding: '1px 5px',
              borderRadius: 4,
              background: ps.beatLevel >= 2 ? 'rgba(255,183,3,0.28)' : 'rgba(148,163,184,0.14)',
              color: ps.beatLevel >= 2 ? '#fde047' : '#94a3b8',
              border: '1px solid rgba(255,183,3,0.4)',
            }}
          >
            BEAT Lv.{ps.beatLevel}
          </span>
        </div>

        {/* Squad Rush + Main/Sub Tactics Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          <button
            type="button"
            data-testid="squad-rush-btn"
            disabled={!rushReady}
            onClick={onActivateSquadRush}
            className={rushReady ? 'tac-btn tac-btn-violet pulse-rush' : 'tac-btn'}
            style={{ minHeight: 30, padding: '3px 9px', fontSize: 11 }}
          >
            {ps.squadRushActiveRemaining > 0
              ? `RUSH ${Math.ceil(ps.squadRushActiveRemaining)}s`
              : ps.squadRushUsed
              ? 'RUSH DONE'
              : `SQUAD RUSH ${Math.floor(ps.squadRushGauge)}%`}
          </button>

          {mainTact && (
            <TacticsActionButton
              slot="main"
              tacticsId={mainTact.id}
              label={`${bi('メイン', 'MAIN', lang)}: ${lang === 'jp' ? mainTact.nameJp.slice(0, 6) : mainTact.nameEn.split(' ')[0]}`}
              accentColor={mainTact.accentColor}
              used={ps.mainTacticsUsed}
              canUse={canUseTactics(state, 'player', 'main').ok}
              onActivate={() => onUseTactics('main')}
              onShowZoom={onShowZoom}
              onHideZoom={onHideZoom}
            />
          )}

          {subTact && (
            <TacticsActionButton
              slot="sub"
              tacticsId={subTact.id}
              label={`${bi('サブ', 'SUB', lang)}: ${lang === 'jp' ? subTact.nameJp.slice(0, 6) : subTact.nameEn.split(' ')[0]}`}
              accentColor={subTact.accentColor}
              used={ps.subTacticsUsed}
              canUse={canUseTactics(state, 'player', 'sub').ok}
              onActivate={() => onUseTactics('sub')}
              onShowZoom={onShowZoom}
              onHideZoom={onHideZoom}
            />
          )}
        </div>
      </div>

      {/* 5-Bay Illuminated Card Scanner Grid */}
      <div className="reader-bays-grid">
        {playerUnits.map((u) => (
          <ReaderSlotCard
            key={u.uid}
            state={state}
            unit={u}
            lang={lang}
            selected={selectedSlot === u.slotIndex}
            onSelect={() => onSelectSlot(u.slotIndex)}
            onStartDeployDrag={(cx, cy) => onStartDeployDrag(u.slotIndex, cx, cy)}
            onUseAbility={() => onUseAbility(u.slotIndex)}
            onUseSp={(opts) => onUseSp(u.slotIndex, opts)}
            onRelocate={(k) => onRelocateDefender(u.slotIndex, k)}
            onShowZoom={onShowZoom}
            onHideZoom={onHideZoom}
          />
        ))}
      </div>
    </div>
  );
};
