import type { SpreadSlot } from '../data/spreads';

export type Phase = 'deck-select' | 'question' | 'shuffle' | 'draw' | 'reveal';

export interface DrawnCard {
  cardId: string;
  reversed: boolean;
}

export interface DrawnTarget {
  slot: SpreadSlot;
  reversed: boolean;
  order: number;
}
