import type { DeckAssetState } from '../../hooks/useDeckAssets';
import type { DeckDefinition } from '../../types/tarot';
import { BrandMark } from './Ornaments';

interface LoadingCurtainProps {
  deck: DeckDefinition;
  assets: DeckAssetState;
  onBack: () => void;
}

/** Full-screen ceremonial loading curtain shown while the deck's card textures awaken. */
export function LoadingCurtain({ deck, assets, onBack }: LoadingCurtainProps) {
  const ready = assets.status === 'ready';
  const error = assets.status === 'error';
  const percent = Math.round(assets.progress * 100);
  return (
    <div className={`curtain ${ready ? 'is-hidden' : ''}`} aria-live="polite">
      <div className="curtain__inner">
        <BrandMark className="curtain__mark" />
        <p className="eyebrow">{error ? '牌面暂时未能抵达' : '正在唤醒牌组'}</p>
        <h2 className="curtain__name">{deck.name}</h2>
        <div className="curtain__bar">
          <span style={{ width: `${percent}%` }} />
        </div>
        <p className="curtain__meta" role={error ? 'alert' : undefined}>
          {error
            ? assets.retry
              ? '牌面加载失败，请检查网络后重试'
              : '当前牌组无法启用，请返回选择其他牌组'
            : `${percent}% · ${deck.cardCount} 张古牌正在归位`}
        </p>
        {error ? (
          <div className="curtain__actions">
            {assets.retry ? (
              <button type="button" className="btn btn--gold btn--sm" onClick={assets.retry}>
                重新加载牌面
              </button>
            ) : null}
            <button type="button" className="btn btn--ghost btn--sm" onClick={onBack}>
              返回牌组
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
