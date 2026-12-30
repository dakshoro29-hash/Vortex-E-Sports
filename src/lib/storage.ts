import type {GameId} from '../shared/gameLogic';

export interface PlayerProgress {
  learnedGames: GameId[];
  completedDrills: string[];
  bestReactionMs: number | null;
  bestNavSeconds: number | null;
  bestComboStreak: number;
  bestTrackingPct: number;
  bestCps: number;
  bestPrecisionScore: number;
  bestDodgeSeconds: number;
  matchesPlayed: number;
  matchesWon: number;
  soundMuted: boolean;
}

const PROGRESS_KEY = 'playcraft_progress_v1';
const NAME_KEY = 'playcraft_player_name_v1';
const SESSION_KEY = 'playcraft_session_id_v1';

const DEFAULT_PROGRESS: PlayerProgress = {
  learnedGames: [],
  completedDrills: [],
  bestReactionMs: null,
  bestNavSeconds: null,
  bestComboStreak: 0,
  bestTrackingPct: 0,
  bestCps: 0,
  bestPrecisionScore: 0,
  bestDodgeSeconds: 0,
  matchesPlayed: 0,
  matchesWon: 0,
  soundMuted: false,
};

export function loadProgress(): PlayerProgress {
  if (typeof window === 'undefined') return {...DEFAULT_PROGRESS};
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {...DEFAULT_PROGRESS};
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      learnedGames: Array.isArray(parsed.learnedGames) ? parsed.learnedGames : [],
      completedDrills: Array.isArray(parsed.completedDrills) ? parsed.completedDrills : [],
      bestReactionMs: typeof parsed.bestReactionMs === 'number' ? parsed.bestReactionMs : null,
      bestNavSeconds: typeof parsed.bestNavSeconds === 'number' ? parsed.bestNavSeconds : null,
      bestComboStreak: typeof parsed.bestComboStreak === 'number' ? parsed.bestComboStreak : 0,
      bestTrackingPct: typeof parsed.bestTrackingPct === 'number' ? parsed.bestTrackingPct : 0,
      bestCps: typeof parsed.bestCps === 'number' ? parsed.bestCps : 0,
      bestPrecisionScore: typeof parsed.bestPrecisionScore === 'number' ? parsed.bestPrecisionScore : 0,
      bestDodgeSeconds: typeof parsed.bestDodgeSeconds === 'number' ? parsed.bestDodgeSeconds : 0,
      matchesPlayed: typeof parsed.matchesPlayed === 'number' ? parsed.matchesPlayed : 0,
      matchesWon: typeof parsed.matchesWon === 'number' ? parsed.matchesWon : 0,
      soundMuted: Boolean(parsed.soundMuted),
    };
  } catch {
    return {...DEFAULT_PROGRESS};
  }
}

export function saveProgress(next: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPlayerName(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NAME_KEY, name.trim().slice(0, 20));
  } catch {
    // Ignore
  }
}

export function getOrCreateSessionId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && /^p_[a-zA-Z0-9_-]{6,48}$/.test(existing)) return existing;
    return undefined;
  } catch {
    return undefined;
  }
}

export function persistSessionId(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, id);
  } catch {
    // Ignore
  }
}
