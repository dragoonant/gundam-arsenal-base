import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  GraduationCap,
  Layers,
  MapPin,
  Play,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CardArtThumb } from '../components/CardArtThumb';
import { useCardInspectHandlers, ZoomTarget } from '../components/CardZoom';
import { ARCADE_STAGES, CHALLENGE_SCENARIOS, getRoleRatio, META_DECKS } from '../data/decks';
import { DOJO_DRILLS } from '../data/drills';
import { bi, TERRAIN_META } from '../data/i18n';
import { computeActiveLinks } from '../data/links';
import { RELEASE } from '../release';
import { PlayerProgress } from '../state/storage';
import { AIDifficulty, ChallengeDef, DeckConfig, LanguageMode, LayoutMode, SaveEnvelope } from '../types/game';

interface HomeLobbyScreenProps {
  progress: PlayerProgress;
  allDecks: DeckConfig[];
  selectedDeck: DeckConfig;
  difficulty: AIDifficulty;
  savedMatch: SaveEnvelope | null;
  saveError: string | null;
  onSelectDeck: (deckId: string) => void;
  onSelectStage: (stageId: string) => void;
  onSelectDifficulty: (d: AIDifficulty) => void;
  onSetLang: (l: LanguageMode) => void;
  onSetLayoutMode: (m: LayoutMode) => void;
  onToggleMute: () => void;
  onToggleCoach: () => void;
  onContinueSave: () => void;
  onDiscardSave: () => void;
  onStartFreeBattle: (enemyDeck: DeckConfig) => void;
  onStartRankMatch: () => void;
  onStartChallenge: (ch: ChallengeDef) => void;
  onStartDrill: (drillId: string) => void;
  onOpenDeckBuilder: () => void;
  onOpenCardTerminal: () => void;
  onShowZoom: (t: ZoomTarget) => void;
  onHideZoom: () => void;
}

const DIFFICULTIES: Array<{ id: AIDifficulty; jp: string; en: string; desc: string; color: string }> = [
  { id: 'novice', jp: '初級', en: 'Novice', desc: 'Forgiving AI for learning gestures & roles', color: '#22e58b' },
  { id: 'pilot', jp: '中級', en: 'Pilot', desc: 'Defends bases, uses Tactics & relocates', color: '#38bdf8' },
  { id: 'ace', jp: '上級', en: 'Ace', desc: 'Counter-lanes Suppressors, Unite SP & Rush', color: '#ffb703' },
  { id: 'newtype', jp: '覇王', en: 'Newtype', desc: 'Japanese national-cabinet tempo & Perfect timing', color: '#ff3b5c' },
];

function getRankTier(rp: number): { jp: string; en: string; color: string } {
  if (rp >= 900) return { jp: 'ニュータイプ', en: 'NEWTYPE', color: '#ff4d8d' };
  if (rp >= 600) return { jp: 'プラチナ', en: 'PLATINUM', color: '#38e2ff' };
  if (rp >= 350) return { jp: 'ゴールド', en: 'GOLD', color: '#ffb703' };
  if (rp >= 180) return { jp: 'シルバー', en: 'SILVER', color: '#cbd5e1' };
  return { jp: 'ブロンズ', en: 'BRONZE', color: '#d97706' };
}

const PreviewPairTile: React.FC<{
  msId: string;
  pilotId: string;
  onShowZoom: (t: ZoomTarget) => void;
  onHideZoom: () => void;
}> = ({ msId, pilotId, onShowZoom, onHideZoom }) => {
  const inspect = useCardInspectHandlers(
    (rect) => ({ kind: 'pair', msId, pilotId, anchorRect: rect }),
    onShowZoom,
    onHideZoom
  );
  return (
    <div {...inspect}>
      <CardArtThumb kind="ms" id={msId} height={62} compact />
    </div>
  );
};

export const HomeLobbyScreen: React.FC<HomeLobbyScreenProps> = ({
  progress,
  allDecks,
  selectedDeck,
  difficulty,
  savedMatch,
  saveError,
  onSelectDeck,
  onSelectStage,
  onSelectDifficulty,
  onSetLang,
  onSetLayoutMode,
  onToggleMute,
  onToggleCoach,
  onContinueSave,
  onDiscardSave,
  onStartFreeBattle,
  onStartRankMatch,
  onStartChallenge,
  onStartDrill,
  onOpenDeckBuilder,
  onOpenCardTerminal,
  onShowZoom,
  onHideZoom,
}) => {
  const [activeTab, setActiveTab] = useState<'arcade' | 'dojo' | 'challenge'>('arcade');
  const [enemyIdx, setEnemyIdx] = useState(1);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const lang = progress.lang;
  const enemyDeck = META_DECKS[enemyIdx % META_DECKS.length];
  const ratio = getRoleRatio(selectedDeck);
  const links = computeActiveLinks(selectedDeck);
  const rankTier = getRankTier(progress.rankPoints);

  return (
    <div className="screen-scroll" data-testid="home-lobby-screen">
      <div style={{ maxWidth: 1220, width: '100%', margin: '0 auto', padding: '14px 16px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Top Terminal Title Bar */}
        <header
          className="tac-panel"
          style={{
            padding: '12px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            borderColor: 'rgba(45, 226, 230, 0.5)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                  color: '#2de2e6',
                }}
              >
                MOBILE SUIT TACTICAL COMMAND TERMINAL
              </span>
              {/* Rule 42 Mandatory Title-Screen Release Version Badge */}
              <span
                data-testid="release-version-badge"
                className="mono"
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: 'rgba(45, 226, 230, 0.16)',
                  border: '1px solid rgba(45, 226, 230, 0.55)',
                  color: '#67e8f9',
                }}
              >
                v{RELEASE.version} · {RELEASE.title}
              </span>
            </div>
            <h1 style={{ margin: 0, fontSize: 'clamp(22px, 3.6vw, 32px)', letterSpacing: '0.04em', lineHeight: 1.1 }}>
              {bi('機動戦士ガンダム アーセナルベース', 'GUNDAM ARSENAL BASE', lang)}
            </h1>
            <div style={{ fontSize: 12, color: '#8aa5c9' }}>
              1:1 Japanese Arcade Practice Simulator · Desktop, Mobile & iPhone Duo · Unofficial Fan Project by <strong>evilgouki</strong>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div
              className="mono"
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                background: 'rgba(8, 18, 35, 0.9)',
                border: `1px solid ${rankTier.color}`,
                fontSize: 11.5,
                color: rankTier.color,
                fontWeight: 800,
              }}
            >
              {bi(rankTier.jp, rankTier.en, lang)} · {progress.rankPoints} RP
            </div>
            <button
              type="button"
              className="tac-btn"
              onClick={() => onSetLang(lang === 'bi' ? 'jp' : lang === 'jp' ? 'en' : 'bi')}
            >
              {lang === 'bi' ? 'JP+EN' : lang.toUpperCase()}
            </button>
            <button
              type="button"
              className="tac-btn"
              onClick={() => onSetLayoutMode(progress.layoutMode === 'horizontal' ? 'vertical' : 'horizontal')}
            >
              {progress.layoutMode === 'horizontal' ? 'Duo Split' : 'Cabinet Stack'}
            </button>
            <button
              type="button"
              className={progress.coachEnabled ? 'tac-btn tac-btn-primary' : 'tac-btn'}
              onClick={onToggleCoach}
            >
              Coach: {progress.coachEnabled ? 'ON' : 'OFF'}
            </button>
            <button type="button" className="tac-btn" onClick={onToggleMute} aria-label="Toggle Mute">
              {progress.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </div>
        </header>

        {/* Rule 22: Corrupt Save Error Banner */}
        {saveError && (
          <div
            data-testid="save-error-banner"
            className="tac-panel"
            style={{
              padding: '10px 14px',
              borderColor: '#ff3b5c',
              background: 'rgba(127, 29, 29, 0.35)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fecaca', fontSize: 13 }}>
              <ShieldAlert size={18} />
              <span>{saveError}</span>
            </div>
            <button type="button" data-testid="discard-corrupt-save-btn" className="tac-btn tac-btn-crimson" onClick={onDiscardSave}>
              Discard Corrupt Save
            </button>
          </div>
        )}

        {/* Rule 22: Continue Saved Match Banner */}
        {savedMatch && (
          <div
            data-testid="continue-save-banner"
            className="tac-panel"
            style={{
              padding: '10px 14px',
              borderColor: '#22e58b',
              background: 'linear-gradient(90deg, rgba(16, 46, 36, 0.88), rgba(10, 22, 38, 0.92))',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#22e58b', letterSpacing: '0.08em' }}>
                MATCH IN PROGRESS (AUTOSAVED)
              </div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                {savedMatch.setup.playerDeck.nameEn} vs {savedMatch.setup.enemyDeck.nameEn} · Count{' '}
                {Math.ceil(savedMatch.snapshot.timeRemaining)}s
              </div>
              <div style={{ fontSize: 11, color: '#8aa5c9' }}>
                Saved {new Date(savedMatch.savedAt).toLocaleTimeString()} · Mode: {savedMatch.setup.mode.toUpperCase()}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button type="button" data-testid="continue-match-btn" className="tac-btn tac-btn-primary" onClick={onContinueSave}>
                <Play size={15} /> {bi('続きから再開', 'Continue Match', lang)}
              </button>
              {!confirmDiscard ? (
                <button type="button" className="tac-btn" onClick={() => setConfirmDiscard(true)}>
                  Discard
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="confirm-discard-save-btn"
                  className="tac-btn tac-btn-crimson"
                  onClick={() => {
                    setConfirmDiscard(false);
                    onDiscardSave();
                  }}
                >
                  Confirm Discard?
                </button>
              )}
            </div>
          </div>
        )}

        {/* Primary Navigation Tabs + Utility Actions */}
        <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              data-testid="tab-arcade"
              className={activeTab === 'arcade' ? 'tac-btn tac-btn-primary' : 'tac-btn'}
              onClick={() => setActiveTab('arcade')}
            >
              <Swords size={15} /> {bi('アーケード対戦', 'Arcade Battle & Rank', lang)}
            </button>
            <button
              type="button"
              data-testid="tab-dojo"
              className={activeTab === 'dojo' ? 'tac-btn tac-btn-primary' : 'tac-btn'}
              onClick={() => setActiveTab('dojo')}
            >
              <GraduationCap size={15} /> {bi('道場・訓練', 'Practice Dojo', lang)} ({progress.completedDrills.length}/{DOJO_DRILLS.length})
            </button>
            <button
              type="button"
              data-testid="tab-challenge"
              className={activeTab === 'challenge' ? 'tac-btn tac-btn-primary' : 'tac-btn'}
              onClick={() => setActiveTab('challenge')}
            >
              <Trophy size={15} /> {bi('チャレンジ', 'Challenge Mode', lang)} ({progress.clearedChallenges.length}/{CHALLENGE_SCENARIOS.length})
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" data-testid="open-deck-builder-btn" className="tac-btn" onClick={onOpenDeckBuilder}>
              <Layers size={15} /> {bi('デッキ編成', 'Deck Builder', lang)}
            </button>
            <button type="button" data-testid="open-card-terminal-btn" className="tac-btn tac-btn-amber" onClick={onOpenCardTerminal}>
              <Sparkles size={15} /> {bi('カード払い出し', 'Card Terminal', lang)} ({progress.gachaTickets})
            </button>
          </div>
        </nav>

        {/* TAB 1: ARCADE BATTLE & RANK MATCH */}
        {activeTab === 'arcade' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 14 }}>
            {/* Left Column: Your 5-Bay Deck Picker */}
            <section className="tac-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 16, color: '#2de2e6' }}>
                  {bi('自軍デッキ選択 (5MS + 5PL)', 'Your 5-Bay Deck', lang)}
                </strong>
                <span className="mono" style={{ fontSize: 12, color: '#fde68a', fontWeight: 800 }}>
                  {ratio.shorthand} · {links.length} Links
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 6 }}>
                {allDecks.map((d) => {
                  const sel = d.id === selectedDeck.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectDeck(d.id)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 7,
                        background: sel ? 'rgba(45, 226, 230, 0.16)' : '#081223',
                        border: sel ? '1.5px solid #2de2e6' : '1px solid rgba(148,163,184,0.2)',
                        color: '#f1f5f9',
                        textAlign: 'left',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 800 }}>{lang === 'jp' ? d.nameJp : d.nameEn}</div>
                      <div style={{ fontSize: 10.5, color: '#8aa5c9' }}>{d.archetypeTag}</div>
                    </button>
                  );
                })}
              </div>

              {/* Preview 5 Units of Selected Deck (hover/hold for CardZoom Rule 32) */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 5 }}>
                {selectedDeck.units.map((u, i) => (
                  <PreviewPairTile key={i} msId={u.msId} pilotId={u.pilotId} onShowZoom={onShowZoom} onHideZoom={onHideZoom} />
                ))}
              </div>
              <div style={{ fontSize: 12, color: '#a8c2e0', lineHeight: 1.4 }}>{selectedDeck.descEn}</div>
            </section>

            {/* Right Column: Opponent, Stage, AI Difficulty, Launch Buttons */}
            <section className="tac-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <strong style={{ fontSize: 16, color: '#ffb703' }}>
                {bi('対戦設定・出撃コマンド', 'Match Setup & Sortie', lang)}
              </strong>

              {/* Stage / Terrain Picker */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: '#8aa5c9' }}>
                  <MapPin size={12} style={{ verticalAlign: 'middle' }} /> {bi('ステージ＆地形適性', 'Stage & Terrain Aptitude', lang)}
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
                  {ARCADE_STAGES.map((st) => {
                    const active = st.id === progress.selectedStageId;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSelectStage(st.id)}
                        className={active ? 'tac-btn tac-btn-primary' : 'tac-btn'}
                        style={{ justifyContent: 'space-between', fontSize: 11.5, padding: '6px 10px' }}
                      >
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {lang === 'jp' ? st.nameJp : st.nameEn.split(':')[0]}
                        </span>
                        <span style={{ fontSize: 10, opacity: 0.9 }}>{TERRAIN_META[st.terrain].jp}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4-Tier AI Difficulty */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: '#8aa5c9' }}>
                  <Cpu size={12} style={{ verticalAlign: 'middle' }} /> {bi('CPU難度', 'Tactical AI Tier', lang)}
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
                  {DIFFICULTIES.map((d) => {
                    const active = difficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onSelectDifficulty(d.id)}
                        style={{
                          padding: '6px 9px',
                          borderRadius: 7,
                          background: active ? `${d.color}24` : '#081223',
                          border: active ? `1.5px solid ${d.color}` : '1px solid rgba(148,163,184,0.2)',
                          color: '#f1f5f9',
                          textAlign: 'left',
                        }}
                      >
                        <div style={{ fontSize: 12.5, fontWeight: 800, color: d.color }}>{bi(d.jp, d.en, lang)}</div>
                        <div style={{ fontSize: 10.5, color: '#8aa5c9' }}>{d.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Opponent Meta Deck Selector */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, background: '#081223', padding: '7px 10px', borderRadius: 7 }}>
                <div style={{ fontSize: 12 }}>
                  <span style={{ color: '#ff3b5c', fontWeight: 800 }}>ENEMY DECK: </span>
                  <strong>{lang === 'jp' ? enemyDeck.nameJp : enemyDeck.nameEn}</strong>
                </div>
                <button type="button" className="tac-btn" style={{ minHeight: 28, padding: '2px 10px', fontSize: 11 }} onClick={() => setEnemyIdx((i) => i + 1)}>
                  Switch Opponent
                </button>
              </div>

              {/* Primary Launch Buttons */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginTop: 'auto' }}>
                <button
                  type="button"
                  data-testid="start-battle-btn"
                  className="tac-btn tac-btn-primary"
                  style={{ minHeight: 48, fontSize: 16 }}
                  onClick={() => onStartFreeBattle(enemyDeck)}
                >
                  <Play size={18} /> {bi('出撃・フリー対戦', 'SORTIE — FREE BATTLE', lang)}
                </button>
                <button
                  type="button"
                  data-testid="start-rank-btn"
                  className="tac-btn tac-btn-violet"
                  style={{ minHeight: 48, fontSize: 15 }}
                  onClick={onStartRankMatch}
                >
                  <Trophy size={17} /> {bi('ランクマッチ', 'RANK MATCH (+RP)', lang)}
                </button>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: PROGRESSIVE ARCADE PRACTICE DOJO (Rule 38) */}
        {activeTab === 'dojo' && (
          <section className="tac-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 17, color: '#2de2e6' }}>
                {bi('アーセナルベース実戦道場（全6ステップ）', 'Arsenal Base Practice Dojo (6 Progressive Lessons)', lang)}
              </strong>
              <span style={{ fontSize: 12, color: '#8aa5c9' }}>
                Start with Lesson 1 for Card Anatomy & 2-Lane Board Tour, then practice real cabinet gestures!
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 10 }}>
              {DOJO_DRILLS.map((dr) => {
                const done = progress.completedDrills.includes(dr.id);
                return (
                  <div
                    key={dr.id}
                    style={{
                      background: '#081223',
                      border: `1.5px solid ${done ? '#22e58b' : 'rgba(45,226,230,0.32)'}`,
                      borderRadius: 9,
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="mono" style={{ fontSize: 11, fontWeight: 800, color: done ? '#22e58b' : '#ffb703' }}>
                        LESSON {dr.number} {dr.lessonType === 'anatomy_tour' ? '· VISUAL TOUR' : '· LIVE DRILL'}
                      </span>
                      {done && <CheckCircle2 size={16} color="#22e58b" />}
                    </div>
                    <strong style={{ fontSize: 15 }}>{bi(dr.titleJp, dr.titleEn, lang)}</strong>
                    <div style={{ fontSize: 12, color: '#a8c2e0', lineHeight: 1.4, flex: 1 }}>{dr.subtitleEn}</div>
                    <button
                      type="button"
                      data-testid={`start-drill-${dr.id}`}
                      className={done ? 'tac-btn' : 'tac-btn tac-btn-primary'}
                      onClick={() => onStartDrill(dr.id)}
                    >
                      <Play size={14} /> {done ? 'Replay Lesson' : 'Start Lesson'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: CHALLENGE MODE (★1–★5 CPU Scenarios) */}
        {activeTab === 'challenge' && (
          <section className="tac-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: 17, color: '#ffb703' }}>
              {bi('チャレンジモード（★1〜★5 CPU戦線）', 'Challenge Mode (★1–★5 CPU Operations)', lang)}
            </strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 10 }}>
              {CHALLENGE_SCENARIOS.map((ch) => {
                const cleared = progress.clearedChallenges.includes(ch.id);
                return (
                  <div
                    key={ch.id}
                    style={{
                      background: '#081223',
                      border: `1.5px solid ${cleared ? '#22e58b' : 'rgba(255,183,3,0.35)'}`,
                      borderRadius: 9,
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="mono" style={{ fontSize: 11, fontWeight: 800, color: '#ffb703' }}>
                        {'★'.repeat(ch.stars)} · REWARD +{ch.rewardTickets} TICKETS
                      </span>
                      {cleared && <CheckCircle2 size={16} color="#22e58b" />}
                    </div>
                    <strong style={{ fontSize: 15 }}>{bi(ch.titleJp, ch.titleEn, lang)}</strong>
                    <div style={{ fontSize: 12, color: '#a8c2e0', lineHeight: 1.4, flex: 1 }}>{ch.descEn}</div>
                    <div style={{ fontSize: 11, color: '#67e8f9' }}>Bonus Goal: {ch.bonusObjectiveEn}</div>
                    <button
                      type="button"
                      data-testid={`start-challenge-${ch.id}`}
                      className="tac-btn tac-btn-amber"
                      onClick={() => onStartChallenge(ch)}
                    >
                      <Swords size={14} /> Launch Operation
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
