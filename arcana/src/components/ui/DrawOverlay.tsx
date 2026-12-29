import { useEffect } from 'react';
import { SPREADS } from '../../data/spreads';
import { REVEAL_DELAY_MS } from '../../config';
import { useReadingStore } from '../../store/useReadingStore';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import type { DeckDefinition } from '../../types/tarot';

export function DrawOverlay({ deck, staticDeck = false }: { deck: DeckDefinition; staticDeck?: boolean }) {
  const spreadId = useReadingStore((state) => state.spreadId);
  const drawn = useReadingStore((state) => state.drawn);
  const drawRandom = useReadingStore((state) => state.drawRandom);
  const drawCard = useReadingStore((state) => state.drawCard);
  const reveal = useReadingStore((state) => state.reveal);
  const touchMode = useMediaQuery('(pointer: coarse)');
  const spread = SPREADS[spreadId];
  const complete = drawn.length >= spread.slots.length;

  useEffect(() => {
    if (!complete) return;
    const timeout = window.setTimeout(() => reveal(), REVEAL_DELAY_MS);
    return () => window.clearTimeout(timeout);
  }, [complete, reveal]);

  return (
    <section className={`draw overlay-layer ${staticDeck ? 'static-mode' : ''}`}>
      <div className="draw__top">
        <p className="eyebrow">
          {deck.name} · {spread.name}
        </p>
        <h2 className="draw__prompt">{complete ? '牌阵已成' : `凭直觉 · 抽取 ${spread.slots.length} 张牌`}</h2>
        <ol className="draw__pips">
          {spread.slots.map((slot, index) => {
            const state = index < drawn.length ? 'is-filled' : index === drawn.length ? 'is-current' : '';
            return (
              <li key={slot.label} className={`draw-pip ${state}`}>
                <span className="draw-pip__mark">{String(index + 1).padStart(2, '0')}</span>
                <span className="draw-pip__label">{slot.label.split(' · ')[0]}</span>
              </li>
            );
          })}
        </ol>
      </div>

      {staticDeck && !complete ? (
        <fieldset className="static-deck">
          <legend className="hint">3D 暂不可用 · 从下面任选一张心仪的牌</legend>
          <div className="static-deck__grid">
            {deck.cards.map((card) => {
              const selected = drawn.some((item) => item.cardId === card.id);
              if (selected) return null;
              return (
                <button
                  key={card.id}
                  className="static-deck__card"
                  type="button"
                  aria-label={`选择第 ${deck.cards.indexOf(card) + 1} 张牌背`}
                  onClick={() => drawCard(card.id)}
                >
                  <img src={deck.back ?? deck.cover} alt="牌背" loading="lazy" decoding="async" />
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div className="draw__bottom">
        {complete ? (
          <p className="draw__done">星辰落定 · 正在展开解读…</p>
        ) : (
          <>
            <p className="hint">{touchMode || staticDeck ? '轻触牌背 · 凭直觉抽取' : '悬停以抬牌 · 点击牌背抽取'}</p>
            <button type="button" className="btn btn--ghost btn--sm" onClick={drawRandom}>
              随机代抽一张
            </button>
          </>
        )}
      </div>
    </section>
  );
}
