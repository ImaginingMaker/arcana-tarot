import { getCardMeaning } from '../../data/decks';
import { SPREADS } from '../../data/spreads';
import { useReadingStore } from '../../store/useReadingStore';
import type { DeckDefinition } from '../../types/tarot';
import { CornerMarks } from './Ornaments';

function disclaimerFor(deck: DeckDefinition): string | null {
  if (deck.id === 'rider-waite') return null;
  if (deck.id === 'sola-busca') {
    return '※ 索拉布斯卡大阿卡纳为独特图像体系，不作牌义映射；小阿卡纳按花色与点数参照韦特体系。';
  }
  return '※ 本古牌组牌义按对应原型参照韦特体系，仅供自省与娱乐。';
}

export function RevealOverlay({ deck }: { deck: DeckDefinition }) {
  const drawn = useReadingStore((state) => state.drawn);
  const spreadId = useReadingStore((state) => state.spreadId);
  const question = useReadingStore((state) => state.question);
  const redraw = useReadingStore((state) => state.redraw);
  const askAgain = useReadingStore((state) => state.askAgain);
  const backToDecks = useReadingStore((state) => state.backToDecks);
  const spread = SPREADS[spreadId];
  const disclaimer = disclaimerFor(deck);

  return (
    <section className="reveal overlay-layer">
      <aside className="panel reveal__panel frame" aria-label="牌阵解读">
        <CornerMarks />
        <header className="reveal__header">
          <p className="eyebrow">牌阵解读 · {spread.name}</p>
          <h1 className="reveal__title">星辰已落定</h1>
          {question ? <p className="reveal__question">「{question}」</p> : null}
          {disclaimer ? <p className="reveal__disclaimer">{disclaimer}</p> : null}
        </header>

        <ol className="reveal__list">
          {drawn.map((item, index) => {
            const card = deck.cards.find((entry) => entry.id === item.cardId);
            if (!card) return null;
            const slot = spread.slots[index];
            const meaning = getCardMeaning(card.meaningKey, item.reversed);
            return (
              <li key={item.cardId} className="reading-entry" style={{ animationDelay: `${120 + index * 70}ms` }}>
                <div className="reading-entry__head">
                  <span className="reading-entry__num">{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <p className="reading-entry__position">{slot?.label ?? `第 ${index + 1} 张`}</p>
                    <h3 className="reading-entry__name">
                      {card.name}
                      <span className="reading-entry__latin">{card.nameEn}</span>
                      <span className={`badge ${item.reversed ? 'badge--rev' : 'badge--up'}`}>
                        {item.reversed ? '逆位' : '正位'}
                      </span>
                    </h3>
                  </div>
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
    </section>
  );
}
