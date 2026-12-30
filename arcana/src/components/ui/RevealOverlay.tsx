import { useEffect, useMemo, useRef, useState } from 'react';
import { getCardMeaning } from '../../data/decks';
import { SPREADS } from '../../data/spreads';
import { matchesMedia, useMediaQuery } from '../../hooks/useMediaQuery';
import { useReadingStore } from '../../store/useReadingStore';
import type { DeckDefinition, TarotCard } from '../../types/tarot';
import { CornerMarks } from './Ornaments';

interface LazyCardImageProps {
  card: TarotCard;
  reversed: boolean;
  failed: boolean;
  onRetry?: () => void;
}

function LazyCardImage({ card, reversed, failed, onRetry }: LazyCardImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(failed);
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);

  return (
    <div className={`card-face-image ${loaded ? 'is-loaded' : ''}`}>
      {!loaded && !(error && !retrying) ? <span className="card-face-image__loading">正在解封牌面…</span> : null}
      {error && !retrying ? (
        <div className="card-face-image__error" role="alert">
          <p>这张牌面暂时未能解码。</p>
          {onRetry ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setLoaded(false);
                setError(false);
                setRetrying(true);
                setAttempt((value) => value + 1);
                onRetry();
              }}
            >
              重试这张牌面
            </button>
          ) : null}
        </div>
      ) : null}
      <img
        key={`${card.id}-${attempt}`}
        src={card.image}
        alt={`${card.name}${reversed ? ' · 逆位' : ' · 正位'}`}
        className={reversed ? 'is-reversed' : ''}
        loading="lazy"
        decoding="async"
        fetchPriority="high"
        onLoad={() => {
          setLoaded(true);
          setRetrying(false);
          setError(false);
        }}
        onError={() => {
          setError(true);
          setRetrying(false);
          setLoaded(false);
        }}
      />
    </div>
  );
}

function disclaimerFor(deck: DeckDefinition): string | null {
  if (deck.id === 'rider-waite') return null;
  if (deck.id === 'sola-busca') {
    return '※ 索拉布斯卡大阿卡纳为独特图像体系，不作牌义映射；小阿卡纳按花色与点数参照韦特体系。';
  }
  return '※ 本古牌组牌义按对应原型参照韦特体系，仅供自省与娱乐。';
}

interface RevealOverlayProps {
  deck: DeckDefinition;
  failedCards?: string[];
  onRetryCard?: (cardId: string) => void;
}

export function RevealOverlay({ deck, failedCards = [], onRetryCard }: RevealOverlayProps) {
  const drawn = useReadingStore((state) => state.drawn);
  const spreadId = useReadingStore((state) => state.spreadId);
  const question = useReadingStore((state) => state.question);
  const redraw = useReadingStore((state) => state.redraw);
  const askAgain = useReadingStore((state) => state.askAgain);
  const backToDecks = useReadingStore((state) => state.backToDecks);
  const isMobile = useMediaQuery('(max-width: 720px)');
  const [expanded, setExpanded] = useState(() => !matchesMedia('(max-width: 720px)'));
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null);
  const closeFocusButtonRef = useRef<HTMLButtonElement>(null);
  const focusDialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const spread = SPREADS[spreadId];
  const disclaimer = disclaimerFor(deck);
  const cardMap = useMemo(() => new Map(deck.cards.map((card) => [card.id, card])), [deck]);
  const focusedCard = focusedCardId ? cardMap.get(focusedCardId) : null;
  const focusedDrawn = focusedCard ? drawn.find((item) => item.cardId === focusedCard.id) : null;

  useEffect(() => {
    if (!focusedCardId) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeFocusButtonRef.current?.focus({ preventScroll: true });
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFocusedCardId(null);
      if (event.key !== 'Tab') return;
      const focusable = Array.from(
        focusDialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]):not([tabindex="-1"]), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (
        event.shiftKey &&
        (document.activeElement === first || !focusDialogRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('keydown', close);
      previousFocusRef.current?.focus({ preventScroll: true });
    };
  }, [focusedCardId]);

  return (
    <section className={`reveal overlay-layer ${expanded ? 'is-expanded' : 'is-collapsed'}`}>
      <aside className="panel reveal__panel frame" aria-label="牌阵解读">
        <CornerMarks />
        {isMobile ? (
          <button
            type="button"
            className="reveal__sheet-toggle"
            aria-expanded={expanded}
            aria-controls="reading-interpretations"
            onClick={() => setExpanded((value) => !value)}
          >
            <span className="reveal__sheet-handle" />
            {expanded ? '收起解读 · 查看牌阵' : '展开解读'}
            <span aria-hidden="true">{expanded ? '⌄' : '⌃'}</span>
          </button>
        ) : null}
        <header className="reveal__header">
          <p className="eyebrow">牌阵解读 · {spread.name}</p>
          <h1 className="reveal__title">星辰已落定</h1>
          {question ? <p className="reveal__question">「{question}」</p> : null}
          {disclaimer ? <p className="reveal__disclaimer">{disclaimer}</p> : null}
        </header>

        <ol id="reading-interpretations" className="reveal__list" aria-live="polite">
          {drawn.map((item, index) => {
            const card = cardMap.get(item.cardId);
            if (!card) return null;
            const slot = spread.slots[index];
            const meaning = getCardMeaning(card.meaningKey, item.reversed);
            return (
              <li key={item.cardId} className="reading-entry" style={{ animationDelay: `${120 + index * 70}ms` }}>
                <div className="reading-entry__head">
                  <span className="reading-entry__num">{String(index + 1).padStart(2, '0')}</span>
                  <button
                    type="button"
                    className="reading-entry__focus"
                    aria-label={`查看${card.name}大图，${item.reversed ? '逆位' : '正位'}`}
                    onClick={() => setFocusedCardId(card.id)}
                  >
                    <span className="reading-entry__position">{slot?.label ?? `第 ${index + 1} 张`}</span>
                    <span className="reading-entry__name">
                      {card.name}
                      <span className="reading-entry__latin">{card.nameEn}</span>
                      <span className={`badge ${item.reversed ? 'badge--rev' : 'badge--up'}`}>
                        {item.reversed ? '逆位' : '正位'}
                      </span>
                    </span>
                  </button>
                </div>

                {meaning ? (
                  <>
                    <div className="reading-entry__keywords">
                      {meaning.side.keywords.map((keyword) => (
                        <span key={keyword} className="keyword">
                          {keyword}
                        </span>
                      ))}
                    </div>
                    <p className="reading-entry__meaning">{meaning.side.meaning}</p>
                    {meaning.side.advice ? (
                      <p className="reading-entry__advice">
                        <span>建议</span>
                        {meaning.side.advice}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="reading-entry__meaning reading-entry__meaning--unmapped">
                    这张牌属于索拉布斯卡独有的英雄与寓言图像体系，与韦特牌义不可直接对应。不妨先静观画面中的姿态与象征，让直觉给出属于你的第一句答案。
                  </p>
                )}

                {slot?.hint ? <p className="reading-entry__hint">牌位 · {slot.hint}</p> : null}
              </li>
            );
          })}
        </ol>

        <footer className="reveal__footer">
          <button type="button" className="btn btn--ghost btn--sm" onClick={askAgain}>
            重新提问
          </button>
          <button type="button" className="btn btn--gold btn--sm" onClick={redraw}>
            再洗一次
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={backToDecks}>
            更换牌组
          </button>
        </footer>
      </aside>

      {focusedCard ? (
        <div
          ref={focusDialogRef}
          className="card-focus"
          role="dialog"
          aria-modal="true"
          aria-label={`${focusedCard.name}牌面`}
        >
          <button
            type="button"
            className="card-focus__backdrop"
            aria-label="关闭牌面"
            tabIndex={-1}
            onClick={() => setFocusedCardId(null)}
          />
          <div className="card-focus__content">
            <LazyCardImage
              key={focusedCard.id}
              card={focusedCard}
              reversed={Boolean(focusedDrawn?.reversed)}
              failed={failedCards.includes(focusedCard.id)}
              onRetry={onRetryCard ? () => onRetryCard(focusedCard.id) : undefined}
            />
            <div className="card-focus__caption">
              <strong>{focusedCard.name}</strong>
              <span>{focusedCard.nameEn}</span>
            </div>
            <button
              type="button"
              className="btn btn--ghost btn--sm card-focus__close"
              ref={closeFocusButtonRef}
              onClick={() => setFocusedCardId(null)}
            >
              关闭
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
