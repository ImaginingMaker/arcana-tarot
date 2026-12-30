import { create } from 'zustand';
import { REVERSED_CHANCE } from '../config';
import { DEFAULT_DECK_ID, getDeck } from '../data/decks';
import type { SpreadId } from '../data/spreads';
import { DEFAULT_SPREAD_ID, SPREADS } from '../data/spreads';
import { randomInt, shuffleArray } from '../lib/random';
import type { DrawNotice, DrawnCard, Phase } from '../types/reading';

interface ReadingStore {
  phase: Phase;
  /** Deck highlighted in the selector. */
  activeDeckId: string;
  /** True while the push-in "enter deck" animation plays on the selector. */
  enteringDeck: boolean;
  /** Deck currently being read; null on the selector screen. */
  deckId: string | null;
  spreadId: SpreadId;
  question: string;
  /** Shuffled order of card ids for the active reading. */
  deckOrder: string[];
  /** Cards drawn so far, in draw order. */
  drawn: DrawnCard[];
  /** 抽牌后鼠标悬停的牌面，用于放大与牌名提示。 */
  hoveredDrawnCardId: string | null;
  /** 最近一次抽牌，用于「第 N 张」即时反馈。 */
  drawNotice: DrawNotice | null;
  /** 点击牌阵中已抽牌后固定的牌，用于字幕与放大牌阵。 */
  selectedDrawnCardId: string | null;
  /** 解读阶段点击牌面后推近镜头放大牌阵。 */
  spreadZoomed: boolean;
  setActiveDeck: (deckId: string) => void;
  requestEnterDeck: (deckId: string) => void;
  enterDeck: (deckId: string) => void;
  setSpread: (spreadId: SpreadId) => void;
  setQuestion: (question: string) => void;
  beginShuffle: () => void;
  finishShuffle: () => void;
  drawCard: (cardId: string) => void;
  drawRandom: () => void;
  setHoveredDrawnCard: (cardId: string | null) => void;
  clearHoveredDrawnCard: (cardId: string) => void;
  clearDrawNotice: () => void;
  selectDrawnCard: (cardId: string) => void;
  toggleSpreadZoom: () => void;
  clearSpreadFocus: () => void;
  reveal: () => void;
  redraw: () => void;
  askAgain: () => void;
  backToDecks: () => void;
}

export const useReadingStore = create<ReadingStore>((set, get) => ({
  phase: 'deck-select',
  activeDeckId: DEFAULT_DECK_ID,
  enteringDeck: false,
  deckId: null,
  spreadId: DEFAULT_SPREAD_ID,
  question: '',
  deckOrder: [],
  drawn: [],
  hoveredDrawnCardId: null,
  drawNotice: null,
  selectedDrawnCardId: null,
  spreadZoomed: false,

  setActiveDeck: (deckId) => {
    const { enteringDeck, phase } = get();
    if (enteringDeck || phase !== 'deck-select') return;
    set({ activeDeckId: deckId });
  },

  requestEnterDeck: (deckId) => {
    const { enteringDeck, phase } = get();
    if (enteringDeck || phase !== 'deck-select') return;
    set({ activeDeckId: deckId, enteringDeck: true });
  },

  enterDeck: (deckId) => {
    getDeck(deckId);
    set({
      phase: 'question',
      activeDeckId: deckId,
      enteringDeck: false,
      deckId,
      spreadId: DEFAULT_SPREAD_ID,
      question: '',
      deckOrder: [],
      drawn: [],
      hoveredDrawnCardId: null,
      drawNotice: null,
      selectedDrawnCardId: null,
      spreadZoomed: false,
    });
  },

  setSpread: (spreadId) => {
    if (get().phase !== 'question') return;
    set({ spreadId });
  },

  setQuestion: (question) => {
    if (get().phase !== 'question') return;
    set({ question });
  },

  beginShuffle: () => {
    const { deckId, phase } = get();
    if (!deckId) return;
    if (phase !== 'question' && phase !== 'reveal') return;
    const deck = getDeck(deckId);
    const order = shuffleArray(deck.cards.map((card) => card.id));
    set({
      phase: 'shuffle',
      deckOrder: order,
      drawn: [],
      hoveredDrawnCardId: null,
      drawNotice: null,
      selectedDrawnCardId: null,
      spreadZoomed: false,
    });
  },

  finishShuffle: () => {
    if (get().phase !== 'shuffle') return;
    set({ phase: 'draw' });
  },

  drawCard: (cardId) => {
    const state = get();
    if (state.phase !== 'draw' || !state.deckId) return;
    const spread = SPREADS[state.spreadId];
    if (state.drawn.length >= spread.slots.length) return;
    if (!state.deckOrder.includes(cardId)) return;
    if (state.drawn.some((item) => item.cardId === cardId)) return;
    const order = state.drawn.length;
    const reversed = randomInt(1000) < REVERSED_CHANCE * 1000;
    set({
      drawn: [...state.drawn, { cardId, reversed }],
      drawNotice: { cardId, order },
      selectedDrawnCardId: null,
      spreadZoomed: false,
    });
  },

  drawRandom: () => {
    const state = get();
    if (state.phase !== 'draw') return;
    const spread = SPREADS[state.spreadId];
    if (state.drawn.length >= spread.slots.length) return;
    const drawnIds = new Set(state.drawn.map((item) => item.cardId));
    const remaining = state.deckOrder.filter((id) => !drawnIds.has(id));
    if (!remaining.length) return;
    get().drawCard(remaining[randomInt(remaining.length)]);
  },

  setHoveredDrawnCard: (cardId) => {
    const state = get();
    if (state.phase !== 'draw' && state.phase !== 'reveal') return;
    if (cardId !== null && !state.drawn.some((item) => item.cardId === cardId)) return;
    if (state.hoveredDrawnCardId === cardId) return;
    set({ hoveredDrawnCardId: cardId });
  },

  clearHoveredDrawnCard: (cardId) => {
    if (get().hoveredDrawnCardId !== cardId) return;
    set({ hoveredDrawnCardId: null });
  },

  clearDrawNotice: () => {
    if (get().drawNotice === null) return;
    set({ drawNotice: null });
  },

  selectDrawnCard: (cardId) => {
    const state = get();
    if (state.phase !== 'draw' && state.phase !== 'reveal') return;
    if (!state.drawn.some((item) => item.cardId === cardId)) return;
    if (state.selectedDrawnCardId === cardId) {
      set({ selectedDrawnCardId: null, spreadZoomed: false });
      return;
    }
    set({
      selectedDrawnCardId: cardId,
      spreadZoomed: state.phase === 'reveal',
      drawNotice: null,
    });
  },

  toggleSpreadZoom: () => {
    const state = get();
    if (state.phase !== 'reveal' || state.drawn.length === 0) return;
    if (state.spreadZoomed) {
      set({ spreadZoomed: false, selectedDrawnCardId: null });
      return;
    }
    set({ spreadZoomed: true, drawNotice: null });
  },

  clearSpreadFocus: () => {
    const state = get();
    if (state.selectedDrawnCardId === null && !state.spreadZoomed) return;
    set({ selectedDrawnCardId: null, spreadZoomed: false });
  },

  reveal: () => {
    const state = get();
    if (state.phase !== 'draw') return;
    const spread = SPREADS[state.spreadId];
    if (state.drawn.length < spread.slots.length) return;
    set({ phase: 'reveal', drawNotice: null, selectedDrawnCardId: null, spreadZoomed: false });
  },

  redraw: () => {
    const { deckId, phase } = get();
    if (!deckId || phase !== 'reveal') return;
    const deck = getDeck(deckId);
    set({
      phase: 'shuffle',
      deckOrder: shuffleArray(deck.cards.map((card) => card.id)),
      drawn: [],
      hoveredDrawnCardId: null,
      drawNotice: null,
      selectedDrawnCardId: null,
      spreadZoomed: false,
    });
  },

  askAgain: () => {
    if (!get().deckId) return;
    set({
      phase: 'question',
      deckOrder: [],
      drawn: [],
      hoveredDrawnCardId: null,
      drawNotice: null,
      selectedDrawnCardId: null,
      spreadZoomed: false,
    });
  },

  backToDecks: () => {
    set({
      phase: 'deck-select',
      enteringDeck: false,
      deckId: null,
      deckOrder: [],
      drawn: [],
      hoveredDrawnCardId: null,
      drawNotice: null,
      selectedDrawnCardId: null,
      spreadZoomed: false,
      question: '',
    });
  },
}));
