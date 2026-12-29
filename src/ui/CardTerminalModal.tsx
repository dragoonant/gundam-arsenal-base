import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { CardArtThumb } from '../components/CardArtThumb';
import { bi, RARITY_META } from '../data/i18n';
import { MOBILE_SUITS } from '../data/mobileSuits';
import { PILOTS } from '../data/pilots';
import { LanguageMode, Rarity } from '../types/game';

interface CardTerminalModalProps {
  tickets: number;
  unlockedCount: number;
  lang: LanguageMode;
  onDispenseCard: (cardId: string) => void;
  onClose: () => void;
}

export const CardTerminalModal: React.FC<CardTerminalModalProps> = ({
  tickets,
  unlockedCount,
  lang,
  onDispenseCard,
  onClose,
}) => {
  const [pulled, setPulled] = useState<{
    kind: 'ms' | 'pilot';
    id: string;
    nameJp: string;
    nameEn: string;
    rarity: Rarity;
    cardNo: string;
  } | null>(null);

  const handleDispense = () => {
    if (tickets <= 0) return;
    const isMs = Math.random() < 0.52;
    const pool = isMs ? MOBILE_SUITS : PILOTS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setPulled({
      kind: isMs ? 'ms' : 'pilot',
      id: pick.id,
      nameJp: pick.nameJp,
      nameEn: pick.nameEn,
      rarity: pick.rarity,
      cardNo: pick.cardNo,
    });
    onDispenseCard(pick.id);
  };

  return (
    <div
      data-testid="card-terminal-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 140,
        background: 'rgba(4, 10, 20, 0.85)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div className="tac-panel" style={{ maxWidth: 420, width: '100%', padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 10.5, fontWeight: 800, color: '#ffb703', letterSpacing: '0.1em' }}>
              ARCADE CARD DISPENSER (NO REAL MONEY)
            </div>
            <strong style={{ fontSize: 19 }}>{bi('カード払い出しターミナル', 'Card Terminal Dispense', lang)}</strong>
          </div>
          <button type="button" className="tac-btn" style={{ minHeight: 30, padding: '2px 8px' }} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#8aa5c9' }}>
          <span>TICKETS: <strong style={{ color: '#fde047' }}>{tickets}</strong></span>
          <span>COLLECTED: <strong style={{ color: '#2de2e6' }}>{unlockedCount} / {MOBILE_SUITS.length + PILOTS.length}</strong></span>
        </div>

        {pulled ? (
          <div
            style={{
              background: '#081223',
              border: `2px solid ${RARITY_META[pulled.rarity].color}`,
              borderRadius: 10,
              padding: 12,
              textAlign: 'center',
              boxShadow: `0 0 28px ${RARITY_META[pulled.rarity].glow}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <CardArtThumb kind={pulled.kind} id={pulled.id} height={150} />
            <div className="mono" style={{ fontSize: 12, fontWeight: 800, color: RARITY_META[pulled.rarity].color }}>
              {pulled.cardNo} · RARITY [{pulled.rarity}]
            </div>
            <strong style={{ fontSize: 18 }}>{bi(pulled.nameJp, pulled.nameEn, lang)}</strong>
          </div>
        ) : (
          <div style={{ padding: '26px 12px', textAlign: 'center', background: '#081223', borderRadius: 10, color: '#8aa5c9', fontSize: 13 }}>
            Earn free Arcade Tickets from Rank Matches & Challenge Scenarios, then dispense cards like at a real Japanese cabinet!
          </div>
        )}

        <button
          type="button"
          className="tac-btn tac-btn-amber"
          disabled={tickets <= 0}
          onClick={handleDispense}
          style={{ minHeight: 44, fontSize: 15 }}
        >
          <Sparkles size={16} /> {bi('カード払い出し (1チケット)', 'Dispense Card (1 Ticket)', lang)}
        </button>
      </div>
    </div>
  );
};
