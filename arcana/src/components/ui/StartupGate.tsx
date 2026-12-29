import type { StartupAssetState } from '../../hooks/useStartupAssets';
import { BrandMark } from './Ornaments';

interface StartupGateProps {
  assets: StartupAssetState;
  ready: boolean;
  onRetry: () => void;
}

export function StartupGate({ assets, ready, onRetry }: StartupGateProps) {
  const failed = assets.status === 'error';
  const percentage = Math.round((assets.loaded / assets.total) * 100);
  const visible = !ready || failed;

  return (
    <div
      className={`startup-curtain ${visible ? '' : 'is-hidden'}`}
      aria-hidden={!visible}
      aria-busy={!failed && !ready}
      data-testid="startup-gate"
    >
      <div className="startup-curtain__inner">
        <BrandMark className="curtain__mark" />
        <p className="eyebrow">ARCANA · PUBLIC DOMAIN ARCHIVE</p>
        <h1>古籍塔罗</h1>
        <p className="startup-curtain__subtitle">展开古牌之前，让尘封的图像与星盘归位</p>
        {failed ? (
          <>
            <p className="startup-curtain__error" role="alert">
              部分牌面未能抵达，仍可重新加载。
            </p>
            <button type="button" className="btn btn--gold" onClick={onRetry}>
              重新开启档案
            </button>
          </>
        ) : (
          <>
            <div className="startup-curtain__progress">
              <progress aria-label="重要资源加载进度" max={assets.total} value={assets.loaded} />
              <div className="startup-curtain__numbers">
                <span>封面 · 字体 · 星盘</span>
                <span>{percentage}%</span>
              </div>
            </div>
            <p className="startup-curtain__hint">重要资源加载完成后，将为你开启档案</p>
          </>
        )}
      </div>
    </div>
  );
}
