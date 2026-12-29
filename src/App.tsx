import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { CardZoom, ZoomTarget } from './components/CardZoom';
import { CHALLENGE_SCENARIOS, getDeckById, META_DECKS } from './data/decks';
import { DOJO_DRILLS, getDrillById } from './data/drills';
import {
  clearMatchSave,
  PlayerProgress,
  readMatchSave,
  readProgress,
  writeProgress,
} from './state/storage';
import { AIDifficulty, ChallengeDef, DeckConfig, LanguageMode, LayoutMode, SaveEnvelope } from './types/game';
import { ArcadeCabinetScreen } from './ui/ArcadeCabinetScreen';
import { CardTerminalModal } from './ui/CardTerminalModal';
import { DeckBuilderScreen } from './ui/DeckBuilderScreen';
import { DojoAnatomyLesson } from './ui/DojoAnatomyLesson';
import { HomeLobbyScreen } from './ui/HomeLobbyScreen';

type ScreenKind = 'lobby' | 'cabinet' | 'dojo_anatomy' | 'deck_builder';

export const App: React.FC = () => {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const autoParam = params.has('auto');
  const fastParam = params.has('fast');

  const [progress, setProgress] = useState<PlayerProgress>(() => readProgress());
  const [difficulty, setDifficulty] = useState<AIDifficulty>('pilot');
  const [screen, setScreen] = useState<ScreenKind>(() => (autoParam ? 'cabinet' : 'lobby'));
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [zoomTarget, setZoomTarget] = useState<ZoomTarget | null>(null);

  const [saveState, setSaveState] = useState<{ save: SaveEnvelope | null; error: string | null }>(() =>
    readMatchSave()
  );

  const [matchConfig, setMatchConfig] = useState<{
    playerDeck: DeckConfig;
    enemyDeck: DeckConfig;
    stageId: string;
    difficulty: AIDifficulty;
    mode: 'free' | 'rank' | 'challenge' | 'drill';
    drillId: string | null;
    challengeId: string | null;
    initialSave: SaveEnvelope | null;
  }>(() => ({
    playerDeck: META_DECKS[0],
    enemyDeck: META_DECKS[1],
    stageId: 'stage_orbital_space',
    difficulty: 'ace',
    mode: 'free',
    drillId: null,
    challengeId: null,
    initialSave: null,
  }));

  // Rule 24 fallback: prevent mobile long-press selection & contextmenu outside text inputs
  useEffect(() => {
    const guard = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      e.preventDefault();
    };
    document.addEventListener('selectstart', guard);
    document.addEventListener('contextmenu', guard);
    return () => {
      document.removeEventListener('selectstart', guard);
      document.removeEventListener('contextmenu', guard);
    };
  }, []);

  // Sync audio mute & persist progress
  useEffect(() => {
    soundEngine.setMuted(progress.muted);
    writeProgress(progress);
  }, [progress]);

  // Clear zoom on screen change (Rule 32)
  useEffect(() => {
    setZoomTarget(null);
    if (screen === 'lobby') {
      setSaveState(readMatchSave());
      void soundEngine.playMusic('title');
    }
  }, [screen]);

  const allDecks = useMemo(() => [...META_DECKS, ...progress.customDecks], [progress.customDecks]);
  const selectedDeck = useMemo(
    () => allDecks.find((d) => d.id === progress.selectedDeckId) ?? META_DECKS[0],
    [allDecks, progress.selectedDeckId]
  );

  const updateProgress = useCallback((fn: (p: PlayerProgress) => PlayerProgress) => {
    setProgress((prev) => fn(prev));
  }, []);

  const launchDrill = useCallback(
    (drillId: string) => {
      const drill = getDrillById(drillId);
      if (!drill) return;
      if (drill.lessonType === 'anatomy_tour') {
        setScreen('dojo_anatomy');
        return;
      }
      setMatchConfig({
        playerDeck: getDeckById(drill.playerDeckId),
        enemyDeck: getDeckById(drill.enemyDeckId),
        stageId: drill.stageId,
        difficulty: drill.aiDifficulty === 'passive' ? 'novice' : drill.aiDifficulty,
        mode: 'drill',
        drillId: drill.id,
        challengeId: null,
        initialSave: null,
      });
      setScreen('cabinet');
    },
    []
  );

  const handleMatchFinished = useCallback(
    (res: { winner: 'player' | 'enemy' | 'draw' | null; mode: 'free' | 'rank' | 'challenge' | 'drill'; challengeId: string | null; drillId: string | null }) => {
      updateProgress((p) => {
        const won = res.winner === 'player';
        let rp = p.rankPoints;
        let tickets = p.gachaTickets + (won ? 2 : 1);
        const cleared = [...p.clearedChallenges];

        if (res.mode === 'rank') {
          rp = Math.max(0, rp + (won ? 45 : p.rankPoints < 180 ? 0 : -20));
        }
        if (res.mode === 'challenge' && won && res.challengeId) {
          const ch = CHALLENGE_SCENARIOS.find((c) => c.id === res.challengeId);
          if (ch && !cleared.includes(ch.id)) {
            cleared.push(ch.id);
            tickets += ch.rewardTickets;
          }
        }
        return {
          ...p,
          rankPoints: rp,
          wins: p.wins + (won ? 1 : 0),
          losses: p.losses + (res.winner === 'enemy' ? 1 : 0),
          gachaTickets: tickets,
          clearedChallenges: cleared,
        };
      });
    },
    [updateProgress]
  );

  return (
    <>
      {screen === 'lobby' && (
        <HomeLobbyScreen
          progress={progress}
          allDecks={allDecks}
          selectedDeck={selectedDeck}
          difficulty={difficulty}
          savedMatch={saveState.save}
          saveError={saveState.error}
          onSelectDeck={(id) => updateProgress((p) => ({ ...p, selectedDeckId: id }))}
          onSelectStage={(id) => updateProgress((p) => ({ ...p, selectedStageId: id }))}
          onSelectDifficulty={setDifficulty}
          onSetLang={(l: LanguageMode) => updateProgress((p) => ({ ...p, lang: l }))}
          onSetLayoutMode={(m: LayoutMode) => updateProgress((p) => ({ ...p, layoutMode: m }))}
          onToggleMute={() => updateProgress((p) => ({ ...p, muted: !p.muted }))}
          onToggleCoach={() => updateProgress((p) => ({ ...p, coachEnabled: !p.coachEnabled }))}
          onContinueSave={() => {
            if (!saveState.save) return;
            const s = saveState.save;
            setMatchConfig({
              playerDeck: s.setup.playerDeck,
              enemyDeck: s.setup.enemyDeck,
              stageId: s.setup.stageId,
              difficulty: s.setup.difficulty,
              mode: s.setup.mode,
              drillId: s.setup.drillId,
              challengeId: s.setup.challengeId,
              initialSave: s,
            });
            setScreen('cabinet');
          }}
          onDiscardSave={() => {
            clearMatchSave();
            setSaveState({ save: null, error: null });
          }}
          onStartFreeBattle={(enemyDeck) => {
            clearMatchSave();
            setMatchConfig({
              playerDeck: selectedDeck,
              enemyDeck,
              stageId: progress.selectedStageId,
              difficulty,
              mode: 'free',
              drillId: null,
              challengeId: null,
              initialSave: null,
            });
            setScreen('cabinet');
          }}
          onStartRankMatch={() => {
            clearMatchSave();
            const tierDiff: AIDifficulty =
              progress.rankPoints >= 600 ? 'newtype' : progress.rankPoints >= 300 ? 'ace' : progress.rankPoints >= 150 ? 'pilot' : 'novice';
            const oppDeck = META_DECKS[Math.floor(Math.random() * META_DECKS.length)];
            setMatchConfig({
              playerDeck: selectedDeck,
              enemyDeck: oppDeck,
              stageId: progress.selectedStageId,
              difficulty: tierDiff,
              mode: 'rank',
              drillId: null,
              challengeId: null,
              initialSave: null,
            });
            setScreen('cabinet');
          }}
          onStartChallenge={(ch: ChallengeDef) => {
            clearMatchSave();
            setMatchConfig({
              playerDeck: selectedDeck,
              enemyDeck: getDeckById(ch.enemyDeckId),
              stageId: ch.stageId,
              difficulty: ch.difficulty,
              mode: 'challenge',
              drillId: null,
              challengeId: ch.id,
              initialSave: null,
            });
            setScreen('cabinet');
          }}
          onStartDrill={launchDrill}
          onOpenDeckBuilder={() => setScreen('deck_builder')}
          onOpenCardTerminal={() => setTerminalOpen(true)}
          onShowZoom={setZoomTarget}
          onHideZoom={() => setZoomTarget(null)}
        />
      )}

      {screen === 'dojo_anatomy' && (
        <DojoAnatomyLesson
          lang={progress.lang}
          onComplete={() =>
            updateProgress((p) => ({
              ...p,
              completedDrills: p.completedDrills.includes('drill_0_anatomy_tour')
                ? p.completedDrills
                : [...p.completedDrills, 'drill_0_anatomy_tour'],
            }))
          }
          onStartNextDrill={() => launchDrill('drill_1_sortie_early')}
          onExit={() => setScreen('lobby')}
        />
      )}

      {screen === 'deck_builder' && (
        <DeckBuilderScreen
          initialDeck={selectedDeck}
          lang={progress.lang}
          onSaveDeck={(deck) => {
            updateProgress((p) => {
              const others = p.customDecks.filter((d) => d.id !== deck.id);
              return { ...p, customDecks: [...others, deck], selectedDeckId: deck.id };
            });
          }}
          onShowZoom={setZoomTarget}
          onHideZoom={() => setZoomTarget(null)}
          onExit={() => setScreen('lobby')}
        />
      )}

      {screen === 'cabinet' && (
        <ArcadeCabinetScreen
          key={`${matchConfig.mode}_${matchConfig.drillId ?? ''}_${matchConfig.initialSave?.savedAt ?? 'new'}`}
          playerDeck={matchConfig.playerDeck}
          enemyDeck={matchConfig.enemyDeck}
          stageId={matchConfig.stageId}
          difficulty={matchConfig.difficulty}
          mode={matchConfig.mode}
          drillId={matchConfig.drillId}
          challengeId={matchConfig.challengeId}
          initialSave={matchConfig.initialSave}
          lang={progress.lang}
          layoutMode={progress.layoutMode}
          muted={progress.muted}
          coachEnabled={progress.coachEnabled}
          autoPlayBoth={autoParam}
          fastMode={fastParam}
          onSetLang={(l) => updateProgress((p) => ({ ...p, lang: l }))}
          onSetLayoutMode={(m) => updateProgress((p) => ({ ...p, layoutMode: m }))}
          onToggleMute={() => updateProgress((p) => ({ ...p, muted: !p.muted }))}
          onShowZoom={setZoomTarget}
          onHideZoom={() => setZoomTarget(null)}
          onDrillCompleted={(id) =>
            updateProgress((p) => ({
              ...p,
              completedDrills: p.completedDrills.includes(id) ? p.completedDrills : [...p.completedDrills, id],
            }))
          }
          onNextDrill={(prefix) => {
            const next = DOJO_DRILLS.find((d) => d.id.startsWith(prefix));
            if (next) launchDrill(next.id);
            else setScreen('lobby');
          }}
          onMatchFinished={handleMatchFinished}
          onExit={() => setScreen('lobby')}
        />
      )}

      {terminalOpen && (
        <CardTerminalModal
          tickets={progress.gachaTickets}
          unlockedCount={progress.unlockedCardIds.length}
          lang={progress.lang}
          onDispenseCard={(cardId) =>
            updateProgress((p) => ({
              ...p,
              gachaTickets: Math.max(0, p.gachaTickets - 1),
              unlockedCardIds: p.unlockedCardIds.includes(cardId) ? p.unlockedCardIds : [...p.unlockedCardIds, cardId],
            }))
          }
          onClose={() => setTerminalOpen(false)}
        />
      )}

      <CardZoom target={zoomTarget} lang={progress.lang} onDismiss={() => setZoomTarget(null)} />
    </>
  );
};
