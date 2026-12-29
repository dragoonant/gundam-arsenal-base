import React, { useEffect, useRef, useState } from 'react';
import { bi } from '../data/i18n';
import { BattleEvent, LanguageMode } from '../types/game';
import { CardArtThumb } from './CardArtThumb';

interface QueuedFx {
  ev: BattleEvent;
  durationMs: number;
  expiresAt: number;
}

interface BattleFxLayerProps {
  events: BattleEvent[];
  lang: LanguageMode;
  fastMode?: boolean;
  onActiveChange?: (active: boolean) => void;
}

function calcReadingMs(ev: BattleEvent): number {
  const words = (ev.headlineEn + ' ' + ev.detailEn).trim().split(/\s+/).length;
  const isMajor =
    ev.kind === 'sp_resolve' ||
    ev.kind === 'squad_rush' ||
    ev.kind === 'climax_boost' ||
    ev.kind === 'tactics_used' ||
    ev.kind === 'base_destroyed';
  const base = isMajor ? 3600 : 2800;
  return Math.min(5200, Math.max(2800, base + words * 110));
}

export const BattleFxLayer: React.FC<BattleFxLayerProps> = ({
  events,
  lang,
  fastMode = false,
  onActiveChange,
}) => {
  const seenSeq = useRef<number>(0);
  const [queue, setQueue] = useState<QueuedFx[]>([]);
  const [paused, setPaused] = useState(false);

  // Enqueue new announce=true events FIFO (Rule 40)
  useEffect(() => {
    if (fastMode) {
      if (events.length > 0) seenSeq.current = events[events.length - 1].seq;
      return;
    }
    const fresh = events.filter((e) => e.seq > seenSeq.current && e.announce);
    if (events.length > 0) {
      seenSeq.current = Math.max(seenSeq.current, events[events.length - 1].seq);
    }
    if (fresh.length === 0) return;

    setQueue((prev) => {
      const next = [...prev];
      const now = Date.now();
      for (const ev of fresh) {
        const dur = calcReadingMs(ev);
        const expiresAt = next.length === 0 ? now + dur : 0;
        next.push({ ev, durationMs: dur, expiresAt });
      }
      if (next.length > 6) {
        return [next[0], ...next.slice(-5)];
      }
      return next;
    });
  }, [events, fastMode]);

  const current = queue[0] ?? null;

  useEffect(() => {
    onActiveChange?.(Boolean(current));
  }, [current, onActiveChange]);

  // Independent interval sweeper (KB gotcha: NEVER clear on [events]!)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (paused) return;
      const now = Date.now();
      setQueue((prev) => {
        if (prev.length === 0) return prev;
        const head = prev[0];
        if (head.expiresAt === 0) {
          const copy = [...prev];
          copy[0] = { ...head, expiresAt: now + head.durationMs };
          return copy;
        }
        if (now >= head.expiresAt) {
          const rest = prev.slice(1);
          if (rest.length > 0) {
            rest[0] = { ...rest[0], expiresAt: now + rest[0].durationMs };
          }
          return rest;
        }
        return prev;
      });
    }, 120);
    return () => window.clearInterval(id);
  }, [paused]);

  // Skip via Space / Enter / Escape
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        skipCurrent();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current]);

  const skipCurrent = () => {
    setPaused(false);
    setQueue((prev) => {
      const rest = prev.slice(1);
      if (rest.length > 0) {
        rest[0] = { ...rest[0], expiresAt: Date.now() + rest[0].durationMs };
      }
      return rest;
    });
  };

  const skipAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPaused(false);
    setQueue([]);
  };

  if (!current) return null;

  const { ev } = current;
  const accent =
    ev.kind === 'squad_rush' || ev.kind === 'sp_resolve' || ev.kind === 'sp_start'
      ? '#c084fc'
      : ev.kind === 'climax_boost' || ev.kind === 'base_destroyed'
      ? '#ff6b2b'
      : ev.kind === 'defender_relocate'
      ? '#22e58b'
      : ev.side === 'player'
      ? '#2de2e6'
      : '#ff3b5c';

  const hasArrow =
    ev.sourceX !== undefined &&
    ev.sourceY !== undefined &&
    ev.targetX !== undefined &&
    ev.targetY !== undefined;

  return (
    <div
      data-testid="effect-announcement-overlay"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        skipCurrent();
      }}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 45,
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingTop: 14,
        background: 'rgba(4, 10, 20, 0.16)',
      }}
    >
      {/* Animated SVG Targeting Arrow & Target Reticle over battlefield (Rule 40) */}
      {hasArrow && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <marker id="gab-fx-arrow" markerWidth="6" markerHeight="6" refX="4.5" refY="3" orient="auto">
              <polygon points="0,0 6,3 0,6" fill={accent} />
            </marker>
          </defs>
          <line
            x1={4.5 + ev.sourceX! * 0.91}
            y1={4.5 + (100 - ev.sourceY!) * 0.91}
            x2={4.5 + ev.targetX! * 0.91}
            y2={4.5 + (100 - ev.targetY!) * 0.91}
            stroke={accent}
            strokeWidth="0.9"
            strokeDasharray="2 1.2"
            markerEnd="url(#gab-fx-arrow)"
          />
          <circle
            cx={4.5 + ev.targetX! * 0.91}
            cy={4.5 + (100 - ev.targetY!) * 0.91}
            r="4.5"
            fill="none"
            stroke={accent}
            strokeWidth="0.7"
          />
          <circle cx={4.5 + ev.targetX! * 0.91} cy={4.5 + (100 - ev.targetY!) * 0.91} r="1.4" fill={accent} />
        </svg>
      )}

      {/* Announcement Card */}
      <div
        className="tac-panel fx-banner-in"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        style={{
          position: 'relative',
          maxWidth: 'min(480px, 92%)',
          width: 'auto',
          padding: '10px 14px',
          borderColor: accent,
          boxShadow: `0 0 28px ${accent}55, 0 10px 28px rgba(0,0,0,0.72)`,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        {ev.sourceMsId && (
          <div style={{ width: 64, flexShrink: 0 }}>
            <CardArtThumb kind="ms" id={ev.sourceMsId} height={64} compact />
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: '1px 6px',
                borderRadius: 4,
                background: `${accent}26`,
                color: accent,
                border: `1px solid ${accent}88`,
                letterSpacing: '0.07em',
              }}
            >
              {ev.side === 'player' ? 'PLAYER' : 'ENEMY'}
            </span>
            <strong style={{ fontSize: 15, color: '#ffffff', letterSpacing: '0.03em' }}>
              {bi(ev.headlineJp, ev.headlineEn, lang)}
            </strong>
          </div>
          <div style={{ fontSize: 12.5, color: '#cfe0f5', lineHeight: 1.35 }}>{ev.detailEn}</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 2 }}>
            <span style={{ fontSize: 10.5, color: '#7fa3cc' }}>
              {paused ? 'PAUSED WHILE READING' : bi('画面タップでスキップ', 'Click/tap anywhere to skip', lang)}
              {queue.length > 1 ? ` (+${queue.length - 1} queued)` : ''}
            </span>
            {queue.length > 1 && (
              <button
                type="button"
                onClick={skipAll}
                className="tac-btn"
                style={{ minHeight: 22, padding: '1px 8px', fontSize: 10.5 }}
              >
                Skip All
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
