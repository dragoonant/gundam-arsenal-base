import { DeckConfig, LanguageMode, LayoutMode, SaveEnvelope } from '../types/game';

export const SAVE_KEY = 'gab-save';
export const PROGRESS_KEY = 'gab-progress';

export interface PlayerProgress {
  lang: LanguageMode;
  layoutMode: LayoutMode;
  coachEnabled: boolean;
  muted: boolean;
  completedDrills: string[];
  clearedChallenges: string[];
  rankPoints: number;
  wins: number;
  losses: number;
  gachaTickets: number;
  unlockedCardIds: string[];
  customDecks: DeckConfig[];
  selectedDeckId: string;
  selectedStageId: string;
}

export const DEFAULT_PROGRESS: PlayerProgress = {
  lang: 'bi',
  layoutMode: 'auto',
  coachEnabled: true,
  muted: false,
  completedDrills: [],
  clearedChallenges: [],
  rankPoints: 100,
  wins: 0,
  losses: 0,
  gachaTickets: 5,
  unlockedCardIds: [],
  customDecks: [],
  selectedDeckId: 'deck_seed_sq_221',
  selectedStageId: 'stage_orbital_space',
};

export interface SaveReadResult {
  save: SaveEnvelope | null;
  error: string | null;
}

export function readMatchSave(): SaveReadResult {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { save: null, error: null };
    const parsed = JSON.parse(raw) as Partial<SaveEnvelope>;
    if (
      !parsed ||
      parsed.game !== 'gundam-arsenal-base' ||
      parsed.version !== 1 ||
      !parsed.snapshot ||
      !parsed.setup ||
      !parsed.snapshot.sides ||
      !Array.isArray(parsed.snapshot.units)
    ) {
      return {
        save: null,
        error: 'Saved match data is unreadable or from an incompatible version.',
      };
    }
    return { save: parsed as SaveEnvelope, error: null };
  } catch {
    return {
      save: null,
      error: 'Saved match data is corrupted and could not be parsed.',
    };
  }
}

export function writeMatchSave(envelope: SaveEnvelope): { ok: boolean; error: string | null } {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(envelope));
    return { ok: true, error: null };
  } catch {
    return { ok: false, error: 'Browser refused localStorage write — match autosave disabled.' };
  }
}

export function clearMatchSave(): void {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function readProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      completedDrills: Array.isArray(parsed.completedDrills) ? parsed.completedDrills : [],
      clearedChallenges: Array.isArray(parsed.clearedChallenges) ? parsed.clearedChallenges : [],
      unlockedCardIds: Array.isArray(parsed.unlockedCardIds) ? parsed.unlockedCardIds : [],
      customDecks: Array.isArray(parsed.customDecks) ? parsed.customDecks : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function writeProgress(p: PlayerProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}
