import { beforeEach, describe, expect, it } from 'vitest';
import { getDeck } from '../data/decks';
import { resetReadingStore } from '../test/helpers';
import { useReadingStore } from './useReadingStore';

const getState = () => useReadingStore.getState();

beforeEach(resetReadingStore);

describe('deck selection phase', () => {
  it('starts on the deck-select screen with sensible defaults', () => {
    const state = getState();
    expect(state.phase).toBe('deck-select');
    expect(state.activeDeckId).toBe('rider-waite');
    expect(state.enteringDeck).toBe(false);
    expect(state.deckId).toBeNull();
    expect(state.spreadId).toBe('three');
    expect(state.question).toBe('');
    expect(state.deckOrder).toEqual([]);
    expect(state.drawn).toEqual([]);
  });

  it('moves the focused deck and guards selection while entering', () => {
    getState().setActiveDeck('marseille');
    expect(getState().activeDeckId).toBe('marseille');

    getState().requestEnterDeck('marseille');
    expect(getState().enteringDeck).toBe(true);
    expect(getState().activeDeckId).toBe('marseille');

    // While the push-in animation plays, focus changes are ignored.
    getState().setActiveDeck('vieville');
    getState().requestEnterDeck('vieville');
    expect(getState().activeDeckId).toBe('marseille');
    expect(getState().enteringDeck).toBe(true);
  });

  it('enters the chosen deck and resets reading data', () => {
    getState().enterDeck('marseille');
    const state = getState();
    expect(state.phase).toBe('question');
    expect(state.deckId).toBe('marseille');
    expect(state.activeDeckId).toBe('marseille');
    expect(state.enteringDeck).toBe(false);
    expect(state.spreadId).toBe('three');
    expect(state.question).toBe('');
    expect(state.deckOrder).toEqual([]);
    expect(state.drawn).toEqual([]);
  });

  it('throws for an unknown deck id before mutating state', () => {
    expect(() => getState().enterDeck('unknown-deck')).toThrow(/Unknown deck/);
    expect(getState().phase).toBe('deck-select');
    expect(getState().deckId).toBeNull();
  });
});

describe('question phase', () => {
  beforeEach(() => {
    getState().enterDeck('rider-waite');
  });

  it('updates spread and question only while in the question phase', () => {
    getState().setSpread('celtic');
    getState().setQuestion('前路如何？');
    expect(getState().spreadId).toBe('celtic');
    expect(getState().question).toBe('前路如何？');

    getState().beginShuffle();
    getState().setSpread('single');
    getState().setQuestion('should be ignored');
    expect(getState().spreadId).toBe('celtic');
    expect(getState().question).toBe('前路如何？');
  });

  it('ignores enter requests outside the selector', () => {
    getState().requestEnterDeck('marseille');
    expect(getState().enteringDeck).toBe(false);
    expect(getState().deckId).toBe('rider-waite');
  });

  it('re-entering a deck resets question, spread and reading data', () => {
    getState().setSpread('single');
    getState().setQuestion('old question');
    getState().backToDecks();
    getState().setActiveDeck('vieville');
    getState().enterDeck('vieville');
    expect(getState().spreadId).toBe('three');
    expect(getState().question).toBe('');
    expect(getState().deckId).toBe('vieville');
  });
});

describe('shuffle phase', () => {
  it('creates a full permutation of the deck when shuffling', () => {
    const deck = getDeck('rider-waite');
    getState().enterDeck(deck.id);
    getState().setQuestion('问题');
    getState().beginShuffle();

    const state = getState();
    expect(state.phase).toBe('shuffle');
    expect(state.deckOrder).toHaveLength(deck.cardCount);
    expect(new Set(state.deckOrder).size).toBe(deck.cardCount);
    expect(new Set(state.deckOrder)).toEqual(new Set(deck.cards.map((card) => card.id)));
    expect(state.drawn).toEqual([]);
  });

  it('only starts from question or reveal with a deck selected', () => {
    getState().beginShuffle();
    expect(getState().phase).toBe('deck-select');

    getState().enterDeck('rider-waite');
    getState().beginShuffle();
    const order = getState().deckOrder;
    getState().beginShuffle();
    expect(getState().deckOrder).toBe(order);

    getState().finishShuffle();
    getState().beginShuffle();
    expect(getState().phase).toBe('draw');
    expect(getState().deckOrder).toBe(order);
  });

  it('finishes shuffling only from the shuffle phase', () => {
    getState().finishShuffle();
    expect(getState().phase).toBe('deck-select');

    getState().enterDeck('rider-waite');
    getState().finishShuffle();
    expect(getState().phase).toBe('question');

    getState().beginShuffle();
    getState().finishShuffle();
    expect(getState().phase).toBe('draw');
    getState().finishShuffle();
    expect(getState().phase).toBe('draw');
  });

  it('shuffles an incomplete historical deck with its 73 cards', () => {
    const deck = getDeck('visconti-sforza');
    getState().enterDeck(deck.id);
    getState().beginShuffle();
    expect(getState().deckOrder).toHaveLength(73);
    expect(new Set(getState().deckOrder)).toEqual(new Set(deck.cards.map((card) => card.id)));
  });
});

describe('draw phase', () => {
  beforeEach(() => {
    getState().enterDeck('rider-waite');
    getState().beginShuffle();
    getState().finishShuffle();
  });

  it('draws valid, unique cards and stops at the spread size', () => {
    const order = getState().deckOrder;
    getState().drawCard(order[0]);
    expect(getState().drawn).toHaveLength(1);
    expect(getState().drawn[0].cardId).toBe(order[0]);
    expect(typeof getState().drawn[0].reversed).toBe('boolean');

    // duplicate, unknown and foreign ids are ignored
    getState().drawCard(order[0]);
    getState().drawCard('not-a-card');
    expect(getState().drawn).toHaveLength(1);

    getState().drawRandom();
    getState().drawRandom();
    expect(getState().drawn).toHaveLength(3);
    const ids = getState().drawn.map((item) => item.cardId);
    expect(new Set(ids).size).toBe(3);
    for (const id of ids) expect(order).toContain(id);

    // spread is full: further draws are ignored
    const snapshot = getState().drawn;
    getState().drawRandom();
    getState().drawCard(order[order.length - 1]);
    expect(getState().drawn).toBe(snapshot);
  });

  it('ignores draws outside the draw phase', () => {
    const order = getState().deckOrder;
    getState().reveal();
    expect(getState().phase).toBe('draw');
    for (let i = 0; i < 3; i += 1) getState().drawRandom();
    getState().reveal();
    expect(getState().phase).toBe('reveal');
    const drawn = getState().drawn;
    getState().drawRandom();
    getState().drawCard(order[order.length - 1]);
    expect(getState().drawn).toBe(drawn);
  });

  it('respects the single-card spread limit', () => {
    resetReadingStore();
    getState().enterDeck('rider-waite');
    getState().setSpread('single');
    getState().beginShuffle();
    getState().finishShuffle();
    expect(getState().deckOrder).toHaveLength(78);
    getState().reveal();
    expect(getState().phase).toBe('draw');
    getState().drawRandom();
    expect(getState().drawn).toHaveLength(1);
    getState().drawRandom();
    getState().drawCard(getState().deckOrder[0]);
    expect(getState().drawn).toHaveLength(1);
    getState().reveal();
    expect(getState().phase).toBe('reveal');
  });

  it('ignores draws before the shuffle completes', () => {
    resetReadingStore();
    getState().enterDeck('rider-waite');
    getState().drawCard('major-00');
    expect(getState().drawn).toEqual([]);
    getState().beginShuffle();
    getState().drawCard('major-00');
    expect(getState().drawn).toEqual([]);
  });
});

describe('reveal, redraw and reset actions', () => {
  beforeEach(() => {
    getState().enterDeck('rider-waite');
    getState().setQuestion('我的问题');
    getState().setSpread('single');
    getState().beginShuffle();
    getState().finishShuffle();
    getState().drawRandom();
    getState().reveal();
  });

  it('reaches the reveal phase with preserved question and spread', () => {
    const state = getState();
    expect(state.phase).toBe('reveal');
    expect(state.question).toBe('我的问题');
    expect(state.spreadId).toBe('single');
    expect(state.drawn).toHaveLength(1);
  });

  it('redraw keeps the question, reshuffles and clears drawn cards', () => {
    const previousOrder = getState().deckOrder;
    getState().redraw();
    expect(getState().phase).toBe('shuffle');
    expect(getState().drawn).toEqual([]);
    expect(getState().deckOrder).toHaveLength(78);
    expect(getState().deckOrder).not.toBe(previousOrder);
    expect(getState().question).toBe('我的问题');
    expect(getState().spreadId).toBe('single');
    getState().finishShuffle();
    expect(getState().phase).toBe('draw');
  });

  it('redraw is ignored outside reveal', () => {
    getState().redraw();
    expect(getState().phase).toBe('shuffle');
    getState().finishShuffle();
    expect(getState().phase).toBe('draw');
    getState().redraw();
    expect(getState().phase).toBe('draw');
  });

  it('askAgain returns to question preserving deck, question and spread', () => {
    getState().askAgain();
    const state = getState();
    expect(state.phase).toBe('question');
    expect(state.deckId).toBe('rider-waite');
    expect(state.question).toBe('我的问题');
    expect(state.spreadId).toBe('single');
    expect(state.deckOrder).toEqual([]);
    expect(state.drawn).toEqual([]);
  });

  it('backToDecks resets the reading session', () => {
    getState().backToDecks();
    const state = getState();
    expect(state.phase).toBe('deck-select');
    expect(state.deckId).toBeNull();
    expect(state.question).toBe('');
    expect(state.deckOrder).toEqual([]);
    expect(state.drawn).toEqual([]);
    expect(state.enteringDeck).toBe(false);
    expect(state.spreadId).toBe('single');
  });

  it('askAgain is ignored without a deck', () => {
    resetReadingStore();
    getState().askAgain();
    expect(getState().phase).toBe('deck-select');
  });
});

describe('抽牌后的悬停状态', () => {
  it('只接受当前牌阵内的牌，并能精确清除', () => {
    expect(getState().setHoveredDrawnCard('major-00')).toBeUndefined();
    expect(getState().hoveredDrawnCardId).toBeNull();

    getState().enterDeck('rider-waite');
    const order = (() => {
      getState().beginShuffle();
      return getState().deckOrder;
    })();
    getState().finishShuffle();
    getState().drawCard(order[0]);

    getState().setHoveredDrawnCard('major-00');
    if (order[0] !== 'major-00') expect(getState().hoveredDrawnCardId).toBeNull();
    getState().setHoveredDrawnCard(order[0]);
    expect(getState().hoveredDrawnCardId).toBe(order[0]);

    const other = order.find((id) => id !== order[0]) as string;
    getState().clearHoveredDrawnCard(other);
    expect(getState().hoveredDrawnCardId).toBe(order[0]);
    getState().clearHoveredDrawnCard(order[0]);
    expect(getState().hoveredDrawnCardId).toBeNull();
  });

  it('重新洗牌与返回牌组时清除悬停', () => {
    getState().enterDeck('rider-waite');
    getState().beginShuffle();
    getState().finishShuffle();
    getState().drawRandom();
    const first = getState().drawn[0].cardId;
    getState().setHoveredDrawnCard(first);
    expect(getState().hoveredDrawnCardId).toBe(first);
    getState().backToDecks();
    expect(getState().hoveredDrawnCardId).toBeNull();
  });
});

describe('抽牌序号提示与牌阵放大', () => {
  beforeEach(() => {
    getState().enterDeck('rider-waite');
    getState().beginShuffle();
    getState().finishShuffle();
  });

  it('每次抽牌记录第几张，随机代抽同样生效', () => {
    const order = getState().deckOrder;
    getState().drawCard(order[0]);
    expect(getState().drawNotice).toEqual({ cardId: order[0], order: 0 });
    getState().drawRandom();
    const second = getState().drawn[1].cardId;
    expect(getState().drawNotice).toEqual({ cardId: second, order: 1 });
    getState().clearDrawNotice();
    expect(getState().drawNotice).toBeNull();
  });

  it('抽牌阶段点击已抽牌只固定字幕，不放大牌阵', () => {
    getState().drawRandom();
    const first = getState().drawn[0].cardId;
    getState().selectDrawnCard(first);
    expect(getState().selectedDrawnCardId).toBe(first);
    expect(getState().spreadZoomed).toBe(false);
    expect(getState().drawNotice).toBeNull();

    getState().selectDrawnCard(first);
    expect(getState().selectedDrawnCardId).toBeNull();

    getState().selectDrawnCard('not-drawn');
    expect(getState().selectedDrawnCardId).toBeNull();
  });

  it('解读阶段点击已抽牌放大牌阵，切换与再次点击正确还原', () => {
    for (let i = 0; i < 3; i += 1) getState().drawRandom();
    getState().reveal();
    const [first, second] = getState().drawn.map((item) => item.cardId);
    getState().selectDrawnCard(first);
    expect(getState().selectedDrawnCardId).toBe(first);
    expect(getState().spreadZoomed).toBe(true);

    getState().selectDrawnCard(second);
    expect(getState().selectedDrawnCardId).toBe(second);
    expect(getState().spreadZoomed).toBe(true);

    getState().selectDrawnCard(second);
    expect(getState().selectedDrawnCardId).toBeNull();
    expect(getState().spreadZoomed).toBe(false);
  });

  it('放大牌阵开关只在解读阶段生效，并可清除焦点', () => {
    getState().drawRandom();
    getState().toggleSpreadZoom();
    expect(getState().spreadZoomed).toBe(false);

    for (let i = 0; i < 2; i += 1) getState().drawRandom();
    getState().reveal();
    getState().toggleSpreadZoom();
    expect(getState().spreadZoomed).toBe(true);
    getState().toggleSpreadZoom();
    expect(getState().spreadZoomed).toBe(false);

    const first = getState().drawn[0].cardId;
    getState().selectDrawnCard(first);
    getState().clearSpreadFocus();
    expect(getState().selectedDrawnCardId).toBeNull();
    expect(getState().spreadZoomed).toBe(false);
  });

  it('进入解读、重新洗牌、再提问与返回牌组都会清理焦点与提示', () => {
    for (let i = 0; i < 3; i += 1) getState().drawRandom();
    const first = getState().drawn[0].cardId;
    getState().selectDrawnCard(first);
    expect(getState().selectedDrawnCardId).toBe(first);
    getState().reveal();
    expect(getState().drawNotice).toBeNull();
    expect(getState().selectedDrawnCardId).toBeNull();
    expect(getState().spreadZoomed).toBe(false);

    getState().selectDrawnCard(first);
    expect(getState().spreadZoomed).toBe(true);
    getState().redraw();
    expect(getState().selectedDrawnCardId).toBeNull();
    expect(getState().spreadZoomed).toBe(false);

    getState().finishShuffle();
    getState().drawRandom();
    getState().askAgain();
    expect(getState().selectedDrawnCardId).toBeNull();
    expect(getState().spreadZoomed).toBe(false);
    expect(getState().drawNotice).toBeNull();

    getState().enterDeck('rider-waite');
    getState().beginShuffle();
    getState().finishShuffle();
    getState().drawRandom();
    getState().backToDecks();
    expect(getState().drawNotice).toBeNull();
    expect(getState().selectedDrawnCardId).toBeNull();
    expect(getState().spreadZoomed).toBe(false);
  });
});
