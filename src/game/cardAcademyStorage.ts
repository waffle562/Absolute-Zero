import { CARD_META } from './cards.ts';

export interface CardAcademySave {
  masteredCardIds: string[];
  bestGauntletScore: number;
  bestStreak: number;
  quizzesCompleted: number;
}

export const CARD_ACADEMY_COUNT = 43;

const ACADEMY_STORAGE_KEY = 'az_card_academy_v1';

export function loadCardAcademySave(): CardAcademySave {
  const fallback: CardAcademySave = {
    masteredCardIds: [],
    bestGauntletScore: 0,
    bestStreak: 0,
    quizzesCompleted: 0,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(ACADEMY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CardAcademySave>;
    return {
      masteredCardIds: Array.isArray(parsed.masteredCardIds)
        ? parsed.masteredCardIds.filter((id): id is string => typeof id === 'string' && Boolean(CARD_META[id]))
        : [],
      bestGauntletScore: typeof parsed.bestGauntletScore === 'number' ? parsed.bestGauntletScore : 0,
      bestStreak: typeof parsed.bestStreak === 'number' ? parsed.bestStreak : 0,
      quizzesCompleted: typeof parsed.quizzesCompleted === 'number' ? parsed.quizzesCompleted : 0,
    };
  } catch {
    return fallback;
  }
}

export function saveCardAcademySave(data: CardAcademySave): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage restrictions
  }
}
