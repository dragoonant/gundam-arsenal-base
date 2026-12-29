import React, { useEffect, useState } from 'react';
import { getMsById } from '../data/mobileSuits';
import { getPilotById } from '../data/pilots';
import { getTacticsById } from '../data/tactics';
import { ROLE_META, COMBAT_TYPE_META, RARITY_META } from '../data/i18n';

interface CardArtThumbProps {
  kind: 'ms' | 'pilot' | 'tactics';
  id: string;
  height?: number | string;
  compact?: boolean;
}

const failedArt = new Set<string>();

export const CardArtThumb: React.FC<CardArtThumbProps> = ({ kind, id, height = 74, compact = false }) => {
  const src = `./art/cards/${id}.webp`;
  const [imgFailed, setImgFailed] = useState(() => failedArt.has(src));

  useEffect(() => {
    setImgFailed(failedArt.has(src));
  }, [src]);

  const ms = kind === 'ms' ? getMsById(id) : undefined;
  const pilot = kind === 'pilot' ? getPilotById(id) : undefined;
  const tactics = kind === 'tactics' ? getTacticsById(id) : undefined;
  const accent = ms?.accentColor ?? pilot?.accentColor ?? tactics?.accentColor ?? '#2de2e6';
  const rarity = ms?.rarity ?? pilot?.rarity;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height,
        borderRadius: 6,
        overflow: 'hidden',
        background: `linear-gradient(145deg, ${accent}33 0%, #091322 72%, #050a14 100%)`,
        border: `1px solid ${accent}55`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt={ms?.nameEn ?? pilot?.nameEn ?? tactics?.nameEn ?? id}
          onError={() => {
            failedArt.add(src);
            setImgFailed(true);
          }}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
            padding: 4,
            textAlign: 'center',
          }}
        >
          <svg width={compact ? 26 : 36} height={compact ? 26 : 36} viewBox="0 0 48 48" aria-hidden="true">
            {kind === 'ms' ? (
              <>
                <polygon points="24,4 40,18 34,42 24,35 14,42 8,18" fill={`${accent}44`} stroke={accent} strokeWidth="2.2" />
                <polyline points="12,14 24,22 36,14" fill="none" stroke="#fbbf24" strokeWidth="2.4" />
                <circle cx="24" cy="26" r="3.5" fill={accent} />
              </>
            ) : kind === 'pilot' ? (
              <>
                <circle cx="24" cy="18" r="9" fill={`${accent}44`} stroke={accent} strokeWidth="2.2" />
                <path d="M10 42 C10 31, 38 31, 38 42 Z" fill={`${accent}33`} stroke={accent} strokeWidth="2" />
              </>
            ) : (
              <>
                <rect x="8" y="8" width="32" height="32" rx="4" fill={`${accent}33`} stroke={accent} strokeWidth="2.2" />
                <path d="M16 24 L22 30 L34 16" fill="none" stroke={accent} strokeWidth="2.8" />
              </>
            )}
          </svg>
          {!compact && (
            <span style={{ fontSize: 9, fontWeight: 700, color: '#9cc0e6', letterSpacing: '0.06em' }}>
              {ms ? COMBAT_TYPE_META[ms.combatType].jp : pilot ? ROLE_META[pilot.role].jp : '作戦'}
            </span>
          )}
        </div>
      )}

      {rarity && (
        <span
          className="mono"
          style={{
            position: 'absolute',
            top: 3,
            left: 3,
            fontSize: 9,
            fontWeight: 800,
            padding: '1px 4px',
            borderRadius: 3,
            background: 'rgba(5, 10, 20, 0.85)',
            color: RARITY_META[rarity].color,
            border: `1px solid ${RARITY_META[rarity].color}88`,
          }}
        >
          {rarity}
        </span>
      )}
    </div>
  );
};
