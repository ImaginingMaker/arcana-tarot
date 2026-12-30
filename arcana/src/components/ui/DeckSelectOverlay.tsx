import { useEffect, useRef } from 'react';
import { DECKS } from '../../data/decks';
import { useReadingStore } from '../../store/useReadingStore';
import { ArrowRightIcon, ChevronLeftIcon, ChevronRightIcon } from './icons';

export function DeckSelectOverlay() {
  const activeDeckId = useReadingStore((state) => state.activeDeckId);
  const enteringDeck = useReadingStore((state) => state.enteringDeck);
  const setActiveDeck = useReadingStore((state) => state.setActiveDeck);
  const requestEnterDeck = useReadingStore((state) => state.requestEnterDeck);

  const index = Math.max(
    0,
    DECKS.findIndex((deck) => deck.id === activeDeckId),
  );
  const deck = DECKS[index];
  const hasPrev = index > 0;
  const hasNext = index < DECKS.length - 1;
  const prev = hasPrev ? DECKS[index - 1] : null;
  const next = hasNext ? DECKS[index + 1] : null;

  const previousIndexRef = useRef(index);
  const direction = index > previousIndexRef.current ? 'next' : index < previousIndexRef.current ? 'prev' : 'initial';
  useEffect(() => {
    previousIndexRef.current = index;
  }, [index]);

  return (
    <section className="deck-select overlay-layer">
      <div className="deck-select__heading">
        <p className="eyebrow">ARCANA · 古籍塔罗</p>
        <h1 className="display-title">择一卷古牌</h1>
        <p className="subtitle">五套公有领域权威历史牌组 · 循时光而上，与星辰对坐</p>
      </div>

      <button
        type="button"
        className="nav-arrow nav-arrow--left"
        onClick={() => prev && setActiveDeck(prev.id)}
        disabled={enteringDeck || !prev}
        aria-label="上一套牌组"
      >
        <ChevronLeftIcon size={22} />
      </button>
      <button
        type="button"
        className="nav-arrow nav-arrow--right"
        onClick={() => next && setActiveDeck(next.id)}
        disabled={enteringDeck || !next}
        aria-label="下一套牌组"
      >
        <ChevronRightIcon size={22} />
      </button>

      <div className="deck-select__bottom">
        <article className={`deck-info deck-info--${direction}`} key={deck.id}>
          <p className="deck-info__meta">
            <span>{deck.era}</span>
            <i className="dot" />
            <span>{deck.origin}</span>
            <i className="dot" />
            <span>{deck.cardCount} 张</span>
          </p>
          <h2 className="deck-info__name">
            {deck.name}
            <span className="deck-info__latin">{deck.nameEn}</span>
          </h2>
          <p className="deck-info__epithet">「{deck.epithet}」</p>
          <p className="deck-info__summary">{deck.summary}</p>
          {deck.note ? <p className="deck-info__note">※ {deck.note}</p> : null}
          <div className="deck-info__actions">
            <button
              type="button"
              className="btn btn--gold"
              onClick={() => requestEnterDeck(deck.id)}
              disabled={enteringDeck}
            >
              {enteringDeck ? '正在步入…' : '步入此牌组'}
              <ArrowRightIcon size={16} className="btn__arrow" />
            </button>
          </div>
          <p className="deck-info__source">
            典藏来源 · {deck.source.name} · {deck.source.license}
          </p>
        </article>

        <div className="deck-dots" role="tablist" aria-label="牌组列表">
          {DECKS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === activeDeckId}
              aria-label={item.name}
              className={`deck-dot ${item.id === activeDeckId ? 'is-active' : ''}`}
              onClick={() => setActiveDeck(item.id)}
            />
          ))}
        </div>
        <p className="hint">← → 切换牌组 · Enter 步入</p>
      </div>
    </section>
  );
}
