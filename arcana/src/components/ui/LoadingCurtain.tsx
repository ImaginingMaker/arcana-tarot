import type { DeckAssetState } from '../../hooks/useDeckAssets';
import type { DeckDefinition } from '../../types/tarot';
import { BrandMark } from './Ornaments';

interface LoadingCurtainProps {
  deck: DeckDefinition;
  assets: DeckAssetState;
}

/** Full-screen ceremonial loading curtain shown while the deck's card textures awaken. */
export function LoadingCurtain({ deck, assets }: LoadingCurtainProps) {
  const ready = assets.status === 'ready';
  const error = assets.status === 'error';
  const percent = Math.round(assets.progress * 100);
  return (
    <div className={`curtain ${ready ? 'is-hidden' : ''}`} aria-live="polite">
      <div className="curtain__inner">
        <BrandMark className="curtain__mark" />
        <p className="eyebrow">正在唤醒牌组</p>
        <h2 className="curtain__name">{deck.name}</h2>
        <div className="curtain__bar">
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="curtain__meta">
          {error ? '牌面加载失败，请刷新后重试' : `${percent}% · ${deck.cardCount} 张古牌正在归位`}
        </p>
      </div>
    </div>
  );
}
