import { SPREAD_LIST } from '../../data/spreads';
import { useReadingStore } from '../../store/useReadingStore';
import type { DeckDefinition } from '../../types/tarot';
import { SparkIcon } from './icons';
import { CornerMarks } from './Ornaments';

const SUGGESTIONS = ['我该如何面对当下的困境？', '这段关系正走向何方？', '此刻最值得我留意的是什么？'];

export function QuestionOverlay({ deck }: { deck: DeckDefinition }) {
  const spreadId = useReadingStore((state) => state.spreadId);
  const question = useReadingStore((state) => state.question);
  const setSpread = useReadingStore((state) => state.setSpread);
  const setQuestion = useReadingStore((state) => state.setQuestion);
  const beginShuffle = useReadingStore((state) => state.beginShuffle);
  const backToDecks = useReadingStore((state) => state.backToDecks);

  return (
    <section className="question overlay-layer">
      <div className="question__intro">
        <p className="eyebrow">
          {deck.name} · {deck.era}
        </p>
        <h1 className="display-title display-title--left">向古牌发问</h1>
        <p className="question__lead">让心念落成一句话。牌不问吉凶，只照见你尚未看见的那一面。</p>
        <p className="question__lore">
          {deck.epithet} —— {deck.summary}
        </p>
      </div>

      <div className="panel question__panel frame">
        <CornerMarks />
        <div className="field">
          <label className="field__label" htmlFor="question-input">
            你的问题
            <span className="field__optional">可留空 · 默念亦可</span>
          </label>
          <textarea
            id="question-input"
            className="textarea"
            rows={3}
            maxLength={140}
            value={question}
            placeholder="在此写下此刻萦绕于心的问题……"
            onChange={(event) => setQuestion(event.target.value.slice(0, 140))}
          />
          <div className="chips">
            {SUGGESTIONS.map((item) => (
              <button key={item} type="button" className="chip" onClick={() => setQuestion(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field__label">选择牌阵</span>
          <div className="spread-grid" role="radiogroup" aria-label="牌阵">
            {SPREAD_LIST.map((spread) => (
              <label key={spread.id} className={`spread-option ${spread.id === spreadId ? 'is-active' : ''}`}>
                <input
                  className="spread-option__input"
                  type="radio"
                  name="spread"
                  value={spread.id}
                  checked={spread.id === spreadId}
                  onChange={() => setSpread(spread.id)}
                />
                <span className="spread-option__top">
                  <span className="spread-option__name">{spread.name}</span>
                  <span className="spread-option__count">{spread.slots.length} 张</span>
                </span>
                <span className="spread-option__latin">{spread.nameEn}</span>
                <span className="spread-option__tagline">{spread.tagline}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="question__actions">
          <button type="button" className="btn btn--ghost" onClick={backToDecks}>
            返回牌组
          </button>
          <button type="button" className="btn btn--gold btn--lg" onClick={beginShuffle}>
            洗牌 · 开启牌阵
            <SparkIcon size={16} className="btn__arrow" />
          </button>
        </div>
      </div>
    </section>
  );
}
