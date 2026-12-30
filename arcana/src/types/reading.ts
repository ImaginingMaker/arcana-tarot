import type { SpreadSlot } from '../data/spreads';

export type Phase = 'deck-select' | 'question' | 'shuffle' | 'draw' | 'reveal';

export interface DrawnCard {
  cardId: string;
  reversed: boolean;
}

export interface DrawNotice {
  cardId: string;
  /** 抽牌序号，从 0 开始，对应牌阵槽位。 */
  order: number;
}

export interface DrawnTarget {
  slot: SpreadSlot;
  reversed: boolean;
  order: number;
}
