import { SHUFFLE_DURATION } from '../../config';
import { getShuffleStyle } from '../../data/shuffleStyles';
import { SPREADS } from '../../data/spreads';
import { useReadingStore } from '../../store/useReadingStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { DeckDefinition } from '../../types/tarot';
import { ChevronRightIcon } from './icons';

export function ShuffleOverlay({ deck }: { deck: DeckDefinition }) {
  const spreadId = useReadingStore((state) => state.spreadId);
  const question = useReadingStore((state) => state.question);
  const finishShuffle = useReadingStore((state) => state.finishShuffle);
  const shuffleStyle = useSettingsStore((state) => state.shuffleStyle);
  const spread = SPREADS[spreadId];
  const style = getShuffleStyle(shuffleStyle);

  return (
    <section className="shuffle overlay-layer">
      <div className="shuffle__center">
        <p className="eyebrow">
          {deck.name} · {spread.name}
        </p>
        <h2 className="shuffle__title">洗牌 · 凝神</h2>
        <p className="shuffle__style">
          {style.name} <span>· {style.nameEn}</span>
        </p>
        {question ? <p className="shuffle__question">「{question}」</p> : null}
        <div className="shuffle__bar">
          <span style={{ animationDuration: `${SHUFFLE_DURATION}s` }} />
        </div>
        <button type="button" className="btn btn--text btn--sm" onClick={finishShuffle}>
          跳过仪式
          <ChevronRightIcon size={14} />
        </button>
      </div>
    </section>
  );
}
