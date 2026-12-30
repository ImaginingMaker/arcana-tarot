import { DEFAULT_DECK_ID } from '../data/decks';
import type { SpreadId } from '../data/spreads';
import { DEFAULT_SPREAD_ID } from '../data/spreads';
import { useReadingStore } from '../store/useReadingStore';
import type { DrawnCard, Phase } from '../types/reading';

/** Restore the zustand store to a clean deck-select state between tests. */
export function resetReadingStore(): void {
  useReadingStore.setState({
    phase: 'deck-select',
    activeDeckId: DEFAULT_DECK_ID,
    enteringDeck: false,
    deckId: null,
    spreadId: DEFAULT_SPREAD_ID,
    question: '',
    deckOrder: [],
    drawn: [],
    hoveredDrawnCardId: null,
  });
}

/** Seed the store directly for overlay component tests. */
export function seedReadingState(patch: {
  phase: Phase;
  deckId?: string;
  spreadId?: SpreadId;
  question?: string;
  deckOrder?: string[];
  drawn?: DrawnCard[];
  activeDeckId?: string;
  enteringDeck?: boolean;
}): void {
  useReadingStore.setState({
    ...patch,
    deckId: patch.deckId ?? null,
    spreadId: patch.spreadId ?? DEFAULT_SPREAD_ID,
    question: patch.question ?? '',
    deckOrder: patch.deckOrder ?? [],
    drawn: patch.drawn ?? [],
    hoveredDrawnCardId: null,
    activeDeckId: patch.activeDeckId ?? DEFAULT_DECK_ID,
    enteringDeck: patch.enteringDeck ?? false,
  });
}
