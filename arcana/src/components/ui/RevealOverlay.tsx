import { useEffect, useMemo, useRef, useState } from 'react';
import { getCardImagery } from '../../data/cardImagery';
import type { ReadingNote } from '../../data/readingNotes';
import { getReadingNote } from '../../data/readingNotes';
import type { SpreadSlot } from '../../data/spreads';
import { SPREADS } from '../../data/spreads';
import { matchesMedia, useMediaQuery } from '../../hooks/useMediaQuery';
import { buildReadingSummary } from '../../lib/readingSummary';
import { useReadingStore } from '../../store/useReadingStore';
import type { DeckDefinition, TarotCard } from '../../types/tarot';
import { ChevronDownIcon, ChevronUpIcon, MinusIcon, PlusIcon } from './icons';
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

interface ReadingEntryProps {
  index: number;
  card: TarotCard;
  reversed: boolean;
  slot: SpreadSlot | undefined;
  imagery: string | null;
  note: ReadingNote | null;
  onFocus: (cardId: string) => void;
}

function ReadingEntry({ index, card, reversed, slot, imagery, note, onFocus }: ReadingEntryProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const detailsId = `card-details-${card.id}`;

  return (
    <li
      key={card.id}
      className={`reading-entry ${detailsOpen ? 'is-expanded' : ''}`}
      style={{ animationDelay: `${120 + index * 70}ms` }}
    >
      <div className="reading-entry__head">
        <span className="reading-entry__num">{String(index + 1).padStart(2, '0')}</span>
        <button
          type="button"
          className="reading-entry__focus"
          aria-label={`查看${card.name}大图，${reversed ? '逆位' : '正位'}`}
          onClick={() => onFocus(card.id)}
        >
          <span className="reading-entry__position">{slot?.label ?? `第 ${index + 1} 张`}</span>
          <span className="reading-entry__name">
            {card.name}
            <span className="reading-entry__latin">{card.nameEn}</span>
            <span className={`badge ${reversed ? 'badge--rev' : 'badge--up'}`}>{reversed ? '逆位' : '正位'}</span>
          </span>
        </button>
      </div>

      {imagery && note ? (
        <>
          <div className="reading-entry__brief">
            <p className="reading-entry__theme">{note.theme}</p>
            <p className="reading-entry__brief-text">{note.brief}</p>
          </div>
          <button
            type="button"
            className="reading-entry__toggle"
            aria-expanded={detailsOpen}
            aria-controls={detailsId}
            onClick={() => {
              const next = !detailsOpen;
              setDetailsOpen(next);
              if (next) {
                // 展开后把详解滚入视野，避免长段文字落在滚动区下方而看不到。
                const revealDetails = () => detailsRef.current?.scrollIntoView?.({ block: 'start' });
                if (typeof requestAnimationFrame === 'function') requestAnimationFrame(revealDetails);
                else revealDetails();
              }
            }}
          >
            {detailsOpen ? '收起详细解读' : '查看详细解读'}
            <span className="reading-entry__toggle-mark" aria-hidden="true">
              {detailsOpen ? <MinusIcon size={10} strokeWidth={2.2} /> : <PlusIcon size={10} strokeWidth={2.2} />}
            </span>
          </button>
          {detailsOpen ? (
            <div ref={detailsRef} id={detailsId} className="reading-entry__details">
              <div className="reading-entry__detail-block">
                <h4>画面与象征</h4>
                <p>{imagery}</p>
              </div>
              <div className="reading-entry__detail-block">
                <h4>牌意展开</h4>
                <p>{note.detail}</p>
              </div>
              <div className="reading-entry__detail-block reading-entry__detail-block--advice">
                <h4>可以怎么做</h4>
                <p>{note.advice}</p>
              </div>
              <div className="reading-entry__detail-block reading-entry__detail-block--question">
                <h4>留给自己的问题</h4>
                <p>{note.question}</p>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <p className="reading-entry__meaning reading-entry__meaning--unmapped">
          这张牌属于索拉布斯卡独有的英雄与寓言图像体系，不能直接套用韦特牌义。先看人物姿态、手中物件和场景，再结合牌位记下最先吸引你的细节。
        </p>
      )}

      {slot?.hint ? <p className="reading-entry__hint">牌位 · {slot.hint}</p> : null}
    </li>
  );
}

interface RevealOverlayProps {
  deck: DeckDefinition;
  failedCards?: string[];
  onRetryCard?: (cardId: string) => void;
  /** 无 WebGL 时没有 3D 牌阵可放大。 */
  canZoomSpread?: boolean;
}

export function RevealOverlay({ deck, failedCards = [], onRetryCard, canZoomSpread = true }: RevealOverlayProps) {
  const drawn = useReadingStore((state) => state.drawn);
  const spreadId = useReadingStore((state) => state.spreadId);
  const question = useReadingStore((state) => state.question);
  const redraw = useReadingStore((state) => state.redraw);
  const askAgain = useReadingStore((state) => state.askAgain);
  const backToDecks = useReadingStore((state) => state.backToDecks);
  const spreadZoomed = useReadingStore((state) => state.spreadZoomed);
  const toggleSpreadZoom = useReadingStore((state) => state.toggleSpreadZoom);
  const isMobile = useMediaQuery('(max-width: 720px)');
  const [expanded, setExpanded] = useState(() => !matchesMedia('(max-width: 720px)'));
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null);
  const closeFocusButtonRef = useRef<HTMLButtonElement>(null);
  const focusDialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const spread = SPREADS[spreadId];
  const disclaimer = disclaimerFor(deck);
  const cardMap = useMemo(() => new Map(deck.cards.map((card) => [card.id, card])), [deck]);
  const summary = useMemo(() => buildReadingSummary(spreadId, drawn, deck), [spreadId, drawn, deck]);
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
            {expanded ? <ChevronDownIcon size={16} /> : <ChevronUpIcon size={16} />}
          </button>
        ) : null}
        <header className="reveal__header">
          <p className="eyebrow">牌阵解读 · {spread.name}</p>
          <h1 className="reveal__title">星辰已落定</h1>
          {question ? <p className="reveal__question">「{question}」</p> : null}
          {disclaimer ? <p className="reveal__disclaimer">{disclaimer}</p> : null}
        </header>

        <div className="reveal__scroll">
          {summary.paragraphs.length > 0 ? (
            <section className="reveal__summary" aria-labelledby="reveal-summary-title">
              <div className="reveal__summary-head">
                <h2 id="reveal-summary-title">整体来看</h2>
                {summary.tags.length > 0 ? (
                  <ul className="reveal__summary-tags" aria-label="牌阵结构">
                    {summary.tags.map((tag) => (
                      <li key={tag}>{tag}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
              {summary.paragraphs.map((paragraph) => (
                <p key={paragraph} className="reveal__summary-text">
                  {paragraph}
                </p>
              ))}
            </section>
          ) : null}

          <ol id="reading-interpretations" className="reveal__list">
            {drawn.map((item, index) => {
              const card = cardMap.get(item.cardId);
              if (!card) return null;
              const slot = spread.slots[index];
              const note = getReadingNote(card.meaningKey, item.reversed);
              const imagery = getCardImagery(card.meaningKey);
              return (
                <ReadingEntry
                  key={item.cardId}
                  index={index}
                  card={card}
                  reversed={item.reversed}
                  slot={slot}
                  imagery={imagery}
                  note={note}
                  onFocus={setFocusedCardId}
                />
              );
            })}
          </ol>
        </div>

        <footer className="reveal__footer">
          {canZoomSpread && drawn.length > 0 ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              aria-pressed={spreadZoomed}
              onClick={() => {
                // 移动端先收起底部抽屉，放大后的牌阵才有完整可视区域。
                if (isMobile) setExpanded(false);
                toggleSpreadZoom();
              }}
            >
              {spreadZoomed ? '还原牌阵' : '放大牌阵'}
            </button>
          ) : null}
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
