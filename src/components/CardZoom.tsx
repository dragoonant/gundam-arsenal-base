import React, { useEffect, useRef } from 'react';
import { GLOSSARY, GlossaryEntry } from '../data/glossary';
import { bi, COMBAT_TYPE_META, RARITY_META, ROLE_META } from '../data/i18n';
import { getLinkById } from '../data/links';
import { getMsById } from '../data/mobileSuits';
import { getPilotById } from '../data/pilots';
import { getTacticsById } from '../data/tactics';
import { LanguageMode } from '../types/game';
import { CardArtThumb } from './CardArtThumb';

export interface ZoomTarget {
  kind: 'pair' | 'ms' | 'pilot' | 'tactics';
  msId?: string;
  pilotId?: string;
  tacticsId?: string;
  anchorRect: { left: number; top: number; width: number; height: number };
}

interface CardZoomProps {
  target: ZoomTarget | null;
  lang: LanguageMode;
  onDismiss: () => void;
}

export const CardZoom: React.FC<CardZoomProps> = ({ target, lang, onDismiss }) => {
  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    const onBlur = () => onDismiss();
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, [target, onDismiss]);

  if (!target) return null;

  const ms = target.msId ? getMsById(target.msId) : undefined;
  const pilot = target.pilotId ? getPilotById(target.pilotId) : undefined;
  const tactics = target.tacticsId ? getTacticsById(target.tacticsId) : undefined;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const isNarrow = vw < 680;
  const cardW = isNarrow ? Math.min(310, vw - 20) : 320;
  const glossaryW = isNarrow ? cardW : 240;
  const totalW = isNarrow ? cardW : cardW + glossaryW + 10;

  let left = target.anchorRect.left + target.anchorRect.width / 2 - totalW / 2;
  left = Math.max(10, Math.min(vw - totalW - 10, left));

  let top = target.anchorRect.top - 12;
  const approxH = isNarrow ? 430 : 355;
  if (top + approxH > vh - 12) {
    top = Math.max(10, target.anchorRect.top - approxH + target.anchorRect.height);
  }
  top = Math.max(10, Math.min(vh - Math.min(approxH, vh - 20) - 10, top));

  // Collect auto keyword & link glossary items
  const glossaryItems: GlossaryEntry[] = [];
  const pushGlossary = (key: string) => {
    const g = GLOSSARY[key];
    if (g && !glossaryItems.some((x) => x.key === g.key)) glossaryItems.push(g);
  };
  if (pilot) pushGlossary(pilot.role);
  if (ms) {
    pushGlossary(ms.combatType);
    if (ms.hasShield) pushGlossary('shield');
    pushGlossary('sp');
    if (ms.sp.partnerMsId) pushGlossary('partner_sp');
  }
  const linkTags = Array.from(new Set([...(ms?.links ?? []), ...(pilot?.links ?? [])]));

  return (
    <div
      data-testid="card-zoom-overlay"
      style={{
        position: 'fixed',
        left,
        top,
        zIndex: 220,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: isNarrow ? 'column' : 'row',
        gap: 10,
        maxWidth: vw - 20,
      }}
    >
      {/* Main Enlarged Card Panel */}
      <div
        className="tac-panel"
        style={{
          width: cardW,
          padding: 12,
          borderColor: 'rgba(45, 226, 230, 0.75)',
          boxShadow: '0 14px 44px rgba(0,0,0,0.82)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {tactics ? (
          <>
            <CardArtThumb kind="tactics" id={tactics.id} height={110} />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, fontWeight: 800, color: tactics.accentColor }}>
                {tactics.slot === 'main' ? bi('メイン作戦', 'MAIN TACTICS', lang) : bi('サブ作戦', 'SUB TACTICS', lang)}
              </span>
              <span className="mono" style={{ fontSize: 11, color: '#22e58b' }}>COST 0 · ONCE</span>
            </div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{bi(tactics.nameJp, tactics.nameEn, lang)}</div>
            <div style={{ fontSize: 13, color: '#c4d8f2', lineHeight: 1.4 }}>{tactics.descEn}</div>
          </>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: ms && pilot ? '1fr 1fr' : '1fr', gap: 8 }}>
              {ms && <CardArtThumb kind="ms" id={ms.id} height={106} />}
              {pilot && <CardArtThumb kind="pilot" id={pilot.id} height={106} />}
            </div>

            {ms && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: 15, color: '#f8fafc' }}>{bi(ms.nameJp, ms.nameEn, lang)}</strong>
                  <span className="mono" style={{ fontSize: 12, fontWeight: 800, color: '#ffb703' }}>
                    COST {ms.cost}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11 }}>
                  <span style={{ color: RARITY_META[ms.rarity].color, fontWeight: 800 }}>{ms.cardNo} [{ms.rarity}]</span>
                  <span style={{ color: COMBAT_TYPE_META[ms.combatType].color, fontWeight: 700 }}>
                    {bi(COMBAT_TYPE_META[ms.combatType].jp, COMBAT_TYPE_META[ms.combatType].en, lang)} · RNG {ms.mainWeaponRange}
                  </span>
                  {ms.hasShield && <span style={{ color: '#38e2ff', fontWeight: 700 }}>SHIELD</span>}
                </div>
                <div className="mono" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, fontSize: 11, background: 'rgba(6,13,25,0.75)', padding: '4px 6px', borderRadius: 5 }}>
                  <span>MOB {ms.mobility}</span>
                  <span>RNG {ms.ranged}</span>
                  <span>MEL {ms.melee}</span>
                  <span>HP {ms.hp}</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#d8b4fe' }}>
                  <strong>SP ({ms.sp.cost}):</strong> {bi(ms.sp.nameJp, ms.sp.nameEn, lang)} · PWR {ms.sp.power}
                </div>
                {ms.ability && (
                  <div style={{ fontSize: 11.5, color: '#67e8f9' }}>
                    <strong>{bi(ms.ability.nameJp, ms.ability.nameEn, lang)}</strong> ({ms.ability.autoOnDeploy ? 'AUTO' : `Cost ${ms.ability.cost}`}): {ms.ability.descEn}
                  </div>
                )}
              </div>
            )}

            {pilot && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, borderTop: ms ? '1px solid rgba(255,255,255,0.1)' : 'none', paddingTop: ms ? 6 : 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <strong style={{ fontSize: 14, color: '#f8fafc' }}>{bi(pilot.nameJp, pilot.nameEn, lang)}</strong>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '1px 6px',
                      borderRadius: 4,
                      background: ROLE_META[pilot.role].bg,
                      color: ROLE_META[pilot.role].color,
                      border: `1px solid ${ROLE_META[pilot.role].border}`,
                    }}
                  >
                    {bi(ROLE_META[pilot.role].jp, ROLE_META[pilot.role].en, lang)} · C{pilot.cost}
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: '#fde68a' }}>
                  <strong>PL SKILL: {bi(pilot.skill.nameJp, pilot.skill.nameEn, lang)}</strong> — {pilot.skill.descEn}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Auto Keyword & Link Glossary Pop-Out */}
      {(glossaryItems.length > 0 || linkTags.length > 0) && (
        <div
          className="tac-panel"
          style={{
            width: glossaryW,
            padding: 10,
            borderColor: 'rgba(181, 107, 255, 0.55)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            maxHeight: 360,
            overflow: 'hidden',
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', color: '#2de2e6' }}>
            {bi('用語・リンクガイド', 'KEYWORD & LINK GUIDE', lang)}
          </div>
          {glossaryItems.slice(0, 4).map((g) => (
            <div key={g.key} style={{ fontSize: 11, lineHeight: 1.32 }}>
              <strong style={{ color: g.color }}>{bi(g.jp, g.en, lang)}:</strong>{' '}
              <span style={{ color: '#c4d8f2' }}>{g.descEn}</span>
            </div>
          ))}
          {linkTags.length > 0 && (
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 5, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {linkTags.slice(0, 3).map((lid) => {
                const l = getLinkById(lid);
                if (!l) return null;
                return (
                  <div key={lid} style={{ fontSize: 10.5, lineHeight: 1.3 }}>
                    <strong style={{ color: '#ffb703' }}>LINK {bi(l.nameJp, l.nameEn, lang)}:</strong>{' '}
                    <span style={{ color: '#a8c2e0' }}>{l.descEn}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Reusable Rule 32 pointer hook: mouse hover + touch tap-and-hold (NEVER click/tap!)
export function useCardInspectHandlers(
  makeTarget: (rect: DOMRect) => ZoomTarget,
  onShow: (t: ZoomTarget) => void,
  onHide: () => void
) {
  const holdTimer = useRef<number | null>(null);
  const startPt = useRef<{ x: number; y: number } | null>(null);
  const heldZoom = useRef(false);

  const clearTimer = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  return {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      onShow(makeTarget(e.currentTarget.getBoundingClientRect()));
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      onHide();
    },
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      clearTimer();
      heldZoom.current = false;
      startPt.current = { x: e.clientX, y: e.clientY };
      const rect = e.currentTarget.getBoundingClientRect();
      holdTimer.current = window.setTimeout(() => {
        heldZoom.current = true;
        onShow(makeTarget(rect));
      }, 380);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse' || !startPt.current) return;
      const d = Math.hypot(e.clientX - startPt.current.x, e.clientY - startPt.current.y);
      if (d > 10) {
        clearTimer();
        if (heldZoom.current) {
          heldZoom.current = false;
          onHide();
        }
      }
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      clearTimer();
      if (heldZoom.current) {
        heldZoom.current = false;
        onHide();
        e.stopPropagation();
      }
    },
    onPointerCancel: () => {
      clearTimer();
      if (heldZoom.current) {
        heldZoom.current = false;
        onHide();
      }
    },
  };
}
